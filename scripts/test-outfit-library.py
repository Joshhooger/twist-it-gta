"""Exercise every captured outfit on a supplied decoded package without editing it."""
import argparse,copy,json,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'app'))
import backend,clothing as c,outfit_library as o,weapons as w

def refused(fn,text):
    try:fn()
    except ValueError as e:assert text in str(e),(text,str(e))
    else:raise AssertionError('Expected refusal: '+text)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('package');p.add_argument('--member',required=True);p.add_argument('--only-new',action='store_true');q=p.parse_args()
    path=Path(q.package);original=path.read_bytes();data=backend.one(backend.members(path),q.member)
    assert len(c.SLOTS)==10 and 25 in c.SLOTS and c.HIDDEN_SLOT==20 and 20 not in c.SLOTS and len(c.OUTFIT_SLOTS)==11
    raw=c.block(data,c.APPEARANCE);wk=c.active_group(raw,c.ACTORS['jason'])
    hidden=c._groups(raw,c.ACTORS['jason'])[c.HIDDEN_SLOT]
    refused(lambda:c.copy_outfit(data,data,'jason',hidden['key'],hidden['key']),'valid target slot')
    if wk is not None:refused(lambda:c.copy_outfit(data,data,'jason',wk,wk),'valid target slot')
    checked=[]
    selected={e['id'] for e in json.loads((ROOT/'build/outfits-new-options.json').read_text())['added']} if q.only_new else set(o.ENTRIES)
    for entry in o.LIBRARY['entries']:
        if entry['id'] not in selected:continue
        who=entry['character'];out,report=o.add(data,who,entry['id'])
        assert report['filledSlotsPreserved']
        row=next(x for x in o.read(out)['characters'] if x['key']==who)
        assert next(e for e in row['entries'] if e['id']==entry['id'])['alreadySaved']
        refused(lambda:o.add(out,who,entry['id']),'already saved')
        other='jason' if who=='lucia' else 'lucia'
        refused(lambda:o.add(data,other,entry['id']),'this character')
        checked.append({'id':entry['id'],'name':entry['name'],**report})
    # Full slots are never overwritten, and this path preserves all ten groups.
    full=data
    for entry in [e for e in o.LIBRARY['entries'] if e['character']=='jason'][:10]:full,_=o.add(full,'jason',entry['id'])
    next_entry=[e for e in o.LIBRARY['entries'] if e['character']=='jason'][10]
    refused(lambda:o.add(full,'jason',next_entry['id']),'filled')
    # Refuse unknown wardrobe schemas before any output is returned.
    e=next(e for e in o.LIBRARY['entries'] if e['wardrobe']);key=next(iter(e['wardrobe']));saved=copy.deepcopy(e['wardrobe'][key])
    try:
        e['wardrobe'][key]['values']['$unknown']=0
        # Remove this spec in a private synthetic fixture so it has to be added.
        # The actual source save already lacks some captured rows; find one.
        candidates=[]
        for entry in o.LIBRARY['entries']:
            state=o._state(data,entry['character']);have={r['data'][w.SPEC]&0xffffffff for r in state[5]}
            candidates.extend((entry,k) for k in entry['wardrobe'] if int(k,16) not in have)
        assert candidates,'Fixture must exercise missing wardrobe additions'
    finally:e['wardrobe'][key]=saved
    entry,key=candidates[0];saved=copy.deepcopy(entry['wardrobe'][key])
    try:
        entry['wardrobe'][key]['values']['$unknown']=0
        refused(lambda:o.add(data,entry['character'],entry['id']),'does not support')
    finally:entry['wardrobe'][key]=saved
    assert path.read_bytes()==original
    assert sum(x['wardrobeItemsAdded'] for x in checked)>0
    sample=next(e for e in checked if e['character']=='lucia')
    fixture={'zip':str(path.resolve()),'member':q.member,'outfitId':sample['id'],'character':sample['character']}
    (ROOT/'build/outfits-fixture.json').write_text(json.dumps(fixture,indent=2),encoding='utf-8')
    report={'outfitsTested':len(checked),'missingWardrobeAdditions':sum(x['wardrobeItemsAdded'] for x in checked),'duplicateRefused':True,'wrongCharacterRefused':True,'fullSlotsRefused':True,'unknownSchemaRefused':True,'originalUnchanged':True,'variants':checked}
    (ROOT/'build/outfits-report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='variants'}))
