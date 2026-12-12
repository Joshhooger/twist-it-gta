"""Apply captured complete outfits to empty slots, with missing wardrobe leaves."""
import copy,json
from pathlib import Path
import clothing as c,clothing_catalog as cc,weapons as w
from provenance import allocate
from save_blocks import block,replace,records

LIBRARY=json.loads((Path(__file__).parent/'outfits-library.json').read_text(encoding='utf-8'))
ENTRIES={e['id']:e for e in LIBRARY['entries']}
if len(ENTRIES)!=len(LIBRARY['entries']):raise ValueError('Duplicate outfit library IDs')

def _group(raw,g):
    value=json.loads(raw[g['start']:g['end']]);value.pop('$key');return value

def _state(data,who):
    save,invs,index,inv,ward,children=cc.inventory(data,who)
    raw=block(data,c.APPEARANCE);groups=c._groups(raw,c.ACTORS[who])
    slots=[groups[i] for i in c.SLOTS]
    worn=c.active_group(raw,c.ACTORS[who])
    empty=[g for g in slots if not g['label'] and not c.get(g['node'],'$0xfb5bb20d')[3][1] and g['key']!=worn]
    return save,invs,index,inv,ward,children,raw,groups,slots,empty

def _missing(entry,inv,children):
    have={r['data'][w.SPEC]&0xffffffff for r in children};missing=[]
    for spec,recipe in entry['wardrobe'].items():
        if int(spec,16) in have:continue
        table=recipe['table']
        if not isinstance(table,int) or not 1<=table<=len(w.TABLES):raise ValueError('Unknown wardrobe table')
        values=recipe['values'];key=w.TABLES[table-1]
        if key not in inv or set(values)|{w.ID,w.PARENT}!=set(inv[key]):raise ValueError('This outfit needs a wardrobe row this save does not support')
        if w.ID in values or w.PARENT in values or values[w.SPEC]&0xffffffff!=int(spec,16):raise ValueError('Invalid outfit wardrobe recipe')
        missing.append(recipe)
    return missing

def read(data):
    characters=[]
    for who in c.ACTORS:
        try:
            _,_,_,inv,_,children,raw,_,slots,empty=_state(data,who)
            worn=c.active_group(raw,c.ACTORS[who])
            info=next(x for x in c.read(data)['characters'] if x['key']==who)
            slot_views=[{'group':str(g['key']),'slot':i+1,'name':info['slots'][i]['name'],
                         'empty':g in empty,'writable':g['key']!=worn} for i,g in enumerate(slots)]
            occupied=[_group(raw,g) for g in slots if g['label']]
            order_problem=''
            try:c._walk(copy.deepcopy(inv))
            except ValueError as e:order_problem=str(e)
            entries=[]
            for entry in LIBRARY['entries']:
                if entry['character']!=who:continue
                owned=entry['group'] in occupied;reason='';missing=[]
                try:missing=_missing(entry,inv,children)
                except ValueError as e:reason=str(e)
                can_replace=not reason and not owned and any(s['writable'] for s in slot_views)
                if owned:reason='Already in saved outfits'
                elif not empty:reason='All 10 outfit slots are filled'
                entries.append({k:entry[k] for k in ('id','name','description','label')}|{'alreadySaved':owned,'canAdd':not reason,'canReplace':can_replace,'reason':reason,'wardrobeItemsToAdd':len(missing)})
            characters.append({'key':who,'name':who.title(),'emptySlots':len(empty),'slots':slot_views,'entries':entries,'inventoryProblem':order_problem})
        except (ValueError,KeyError,AssertionError) as e:
            characters.append({'key':who,'name':who.title(),'emptySlots':0,'entries':[],'reason':str(e)})
    return {'characters':characters,'experimental':True,'evidence':LIBRARY['gameEvidence']}

def add(data,who,key,target_group=None,replace_confirmed=False):
    if who not in c.ACTORS:raise ValueError('Choose Lucia or Jason')
    entry=ENTRIES.get(key)
    if not entry or entry['character']!=who:raise ValueError('Choose a prebuilt outfit for this character')
    save,invs,index,inv,ward,children,raw,groups,slots,empty=_state(data,who)
    if any(_group(raw,g)==entry['group'] for g in slots if g['label']):raise ValueError('This outfit is already saved; nothing changed')
    if target_group is None:
        if not empty:raise ValueError('All 10 outfit slots are filled; choose a slot to replace')
        target=empty[0]
    else:
        if isinstance(target_group,bool):raise ValueError('Choose a valid outfit slot')
        targets=[g for g in slots if g['key']==int(target_group) and g['key']!=c.active_group(raw,c.ACTORS[who])]
        if len(targets)!=1:raise ValueError('Choose a listed slot that is not currently worn')
        target=targets[0]
        if target not in empty and replace_confirmed is not True:raise ValueError('Confirm replacing this saved outfit first')
    missing=_missing(entry,inv,children) # Validate all recipes before changing anything.
    other=copy.deepcopy(invs[:index]+invs[index+1:])
    before_rows={r['data'][w.ID]:copy.deepcopy(r['data']) for r in w.check(inv)}
    if missing:
        # Preserve the captured values; allocate only IDs and bind to this wardrobe.
        c._walk(inv,repair=True)
        wardid=ward['data'][w.ID];reg=w.arr(inv[w.REG])
        if wardid not in reg:raise ValueError('Wardrobe is missing from parent register')
        used=w._all_ids(invs)
        for recipe in missing:
            table=w.TABLES[recipe['table']-1];values=copy.deepcopy(recipe['values'])
            values[w.ID]=allocate(used);values[w.PARENT]=reg.index(wardid)
            position=len(w.optional(inv[table][w.ID]))
            for field,value in values.items():w.arr(inv[table][field]).append(value)
            w.arr(inv[w.INDEX]).append((position<<4)|recipe['table'])
        c._walk(inv,repair=True)
        result=save.to_bytes()
    else:result=data
    newgroup=copy.deepcopy(entry['group'])
    newgroup={'$key':json.loads(raw[c.get(target['node'],'$key')[1]:c.get(target['node'],'$key')[2]]),**newgroup}
    newbytes=json.dumps(newgroup,separators=(',',':'),ensure_ascii=True).encode()
    appearance=raw[:target['start']]+newbytes+raw[target['end']:]
    result=replace(result,{c.APPEARANCE:appearance})
    aftersave,afterinvs,afterindex,afterinv,_,afterchildren,afterraw,aftergroups,_,_=_state(result,who)
    if invs[:index]+invs[index+1:]!=other or afterinvs[:afterindex]+afterinvs[afterindex+1:]!=other:raise ValueError('Another inventory changed')
    afterrows={r['data'][w.ID]:r['data'] for r in w.check(afterinv)}
    if any(afterrows.get(uid)!=row for uid,row in before_rows.items()):raise ValueError('An existing inventory row changed')
    if _missing(entry,afterinv,afterchildren):raise ValueError('Outfit wardrobe items did not read back')
    for g,after in zip(groups,aftergroups):
        expected=newbytes if g['key']==target['key'] else raw[g['start']:g['end']]
        if afterraw[after['start']:after['end']]!=expected:raise ValueError('An outfit group did not read back exactly')
    # Other actors and all unrelated sections remain byte-for-byte unchanged.
    if afterraw!=appearance:raise ValueError('Appearance write changed unrelated bytes')
    inventory_id=save.records[save.block_no][0]
    for rec in records(data):
        if rec[0] not in (inventory_id,c.APPEARANCE) and block(result,rec[0])!=block(data,rec[0]):raise ValueError('An unrelated block changed')
    return result,{'character':who,'outfit':entry['name'],'slot':c.SLOTS.index(next(i for i in c.SLOTS if groups[i]['key']==target['key']))+1,
                   'wardrobeItemsAdded':len(missing),'filledSlotsPreserved':target in empty,'replaced':target not in empty,'experimental':True,'gameTestedVariant':False}

def delete(data,who,target_group):
    if who not in c.ACTORS:raise ValueError('Choose Lucia or Jason')
    _,_,_,_,_,_,raw,_,slots,empty=_state(data,who)
    if isinstance(target_group,bool):raise ValueError('Choose a valid outfit slot')
    targets=[g for g in slots if g['key']==int(target_group) and g['key']!=c.active_group(raw,c.ACTORS[who])]
    if len(targets)!=1:raise ValueError('Choose a listed slot that is not currently worn')
    target=targets[0]
    if target in empty:raise ValueError('That outfit slot is already empty')
    current=_group(raw,target)
    if set(current)!={'$0xfb5bb20d','$0x890aca98','$0xce95106e','$0xd690d968'}:raise ValueError('Unknown outfit layout; nothing changed')
    # Empty group shape witnessed in game-written saved outfits. Owned garments remain.
    new={'$key':json.loads(raw[c.get(target['node'],'$key')[1]:c.get(target['node'],'$key')[2]]),
         '$0xfb5bb20d':[],'$0x890aca98':[],'$0xce95106e':{'$data':'0x00000000'},'$0xd690d968':0}
    encoded=json.dumps(new,separators=(',',':')).encode();appearance=raw[:target['start']]+encoded+raw[target['end']:]
    after=replace(data,{c.APPEARANCE:appearance});state=_state(after,who)
    if not any(g['key']==target['key'] for g in state[9]):raise ValueError('Empty slot did not read back')
    for rec in records(data):
        if rec[0]!=c.APPEARANCE and block(after,rec[0])!=block(data,rec[0]):raise ValueError('Unrelated block changed')
    if block(after,c.APPEARANCE)!=appearance:raise ValueError('Unrelated appearance data changed')
    return after,{'character':who,'slot':slots.index(target)+1,'deleted':True,'wardrobeItemsKept':True}
