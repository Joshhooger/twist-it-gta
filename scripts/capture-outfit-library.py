"""Capture whole saved outfits and matching wardrobe leaves; never package donor IDs."""
import argparse,csv,hashlib,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'app'))
import backend,clothing as c,clothing_catalog as cc,weapons as w

def capture(inputs,labels):
    entries={};sources=[]
    for path in inputs:
        sources.append({'file':str(path),'sha256':backend.sha(Path(path).read_bytes())})
        for member,data in backend.members(path):
            if data[:4]!=b'JSAV':continue
            try:raw=c.block(data,c.APPEARANCE)
            except ValueError:continue
            for who,actor in c.ACTORS.items():
                _,_,_,inv,ward,children=cc.inventory(data,who)
                allrows=w.rows(inv);reg=w.arr(inv[w.REG])
                for index,g in enumerate(c._groups(raw,actor)):
                    if index not in c.OUTFIT_SLOTS or not g['label']:continue
                    group=json.loads(raw[g['start']:g['end']]);group.pop('$key')
                    pieces=group['$0xfb5bb20d']
                    if not pieces:continue
                    serial=json.dumps(group,sort_keys=True,separators=(',',':'))
                    key=who+'-'+hashlib.sha256(serial.encode()).hexdigest()[:16]
                    recipes={};unmatched=[]
                    for spec in sorted({c._number(p['$0x65121749']) for p in pieces}):
                        matches=[r for r in children if r['data'][w.SPEC]&0xffffffff==spec]
                        if not matches:unmatched.append(f'{spec:08x}');continue
                        row=matches[0];ident=row['data'][w.ID]
                        if any(reg[r['data'][w.PARENT]]==ident for r in allrows if r['data'][w.ID]!=ident):
                            raise ValueError('Outfit wardrobe piece has child rows; capture a subtree before supporting it')
                        values={k:v for k,v in row['data'].items() if k not in (w.ID,w.PARENT)}
                        recipes[f'{spec:08x}']={'table':row['table'],'values':values}
                    name=c.OBSERVED_LABELS.get(who,{}).get(g['label']) or labels.get(g['label']) or c.LABELS.get(g['label']) or f'Outfit {g["label"]:08X}'
                    entry={'id':key,'character':who,'name':name,'label':f'{g["label"]:08x}',
                           'description':f'{who.title()} saved outfit · {len(pieces)} recorded pieces',
                           'group':group,'wardrobe':recipes,'nonWardrobePieceIds':unmatched}
                    if key in entries:
                        # A later donor can supply wardrobe leaves absent from an earlier capture.
                        entries[key]['wardrobe'].update(recipes)
                        entries[key]['nonWardrobePieceIds']=[x for x in entries[key]['nonWardrobePieceIds'] if x not in recipes]
                    else:entries[key]=entry
    result=sorted(entries.values(),key=lambda e:(e['character'],e['name'].lower(),e['id']))
    unknown=0
    for e in result:
        if e['name']=='Outfit' or e['name'].startswith('Outfit '):
            unknown+=1;e['name']='Unknown outfit '+str(unknown)
    counts={}
    for e in result:counts[(e['character'],e['name'])]=counts.get((e['character'],e['name']),0)+1
    versions={}
    for e in result:
        pair=(e['character'],e['name']);versions[pair]=versions.get(pair,0)+1
        if counts[pair]>1:e['description']+=' · version '+str(versions[pair])
    return {'version':1,'source':'Captured saved-outfit groups; game labels where known. No donor saves or instance IDs.',
            'gameEvidence':'Whole-group copy plus missing wardrobe leaves confirmed in game in handoff, 2026-12-03; each library variant still needs testing.',
            'entries':result},sources

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--input',action='append',required=True);p.add_argument('--labels',required=True);p.add_argument('--output',required=True);p.add_argument('--private-report',required=True);q=p.parse_args()
    with open(q.labels,encoding='utf-8-sig') as f:labels={int(r['hash_hex'],16):r['display_text'].strip() for r in csv.DictReader(f)}
    data,sources=capture(q.input,labels)
    Path(q.output).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    Path(q.private_report).write_text(json.dumps({'sources':sources,'counts':{who:sum(e['character']==who for e in data['entries']) for who in c.ACTORS}},indent=2),encoding='utf-8')
    print(json.dumps({'entries':len(data['entries']),'characters':{who:sum(e['character']==who for e in data['entries']) for who in c.ACTORS}}))
