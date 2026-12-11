"""Browse game garment facts; add only captured, supported wardrobe-leaf recipes."""
import copy, json
from pathlib import Path
import clothing as c
import gta6_money as m
import weapons as w
from provenance import allocate

CATALOG=json.loads((Path(__file__).parent/'clothing-catalog.json').read_text(encoding='utf-8'))
ENTRIES={e['id']:e for e in CATALOG['entries']}
OWNERS={'lucia':0xc0000002,'jason':0xc0000003}
# The game expects exactly one entry in these barber slots. They are styles,
# not collectible garments; granting every style can lock the barber menu.
BARBER_SLOTS={0x68146fbf,0xc428c925,0x1eeeb258,0x104ddb0a,0xda736954}

def inventory(data,character):
    if character not in OWNERS:raise ValueError('Choose Lucia or Jason')
    save=m.Save(data);invs=save.block[m.K_ROOT][m.K_PARENT][m.K_INVENTORIES]
    matches=[i for i,x in enumerate(invs) if c._number(x.get('$0x3e226822',0))==OWNERS[character]]
    if len(matches)!=1:raise ValueError('Character wardrobe is unavailable or ambiguous')
    inv=invs[matches[0]];rows=w.rows(inv);reg=w.arr(inv[w.REG])
    wards=[r for r in rows if r['data'][w.CAT]&0xffffffff==c._joaat('slotid_wardrobe')]
    if len(wards)!=1:raise ValueError('Expected exactly one wardrobe container')
    ward=wards[0]
    children=[r for r in rows if 0<=r['data'][w.PARENT]<len(reg) and reg[r['data'][w.PARENT]]==ward['data'][w.ID] and r is not ward]
    return save,invs,matches[0],inv,ward,children

def read(data,character):
    _,_,_,inv,_,children=inventory(data,character)
    have={r['data'][w.SPEC]&0xffffffff for r in children};problem=''
    try:c._walk(inv)
    except ValueError as e:problem=str(e)
    rows=[]
    for entry in CATALOG['entries']:
        if entry['character']!=character:continue
        # Replace placeholders only; never overwrite a known game/display name.
        display=entry
        if entry['name'].lower().startswith(('unnamed ', 'unknown ')):
            from hash_names import label as reference_label
            name=reference_label(entry['spec'], 'garment_') or reference_label(entry['spec'], 'cosmetic_')
            if name:display={**entry,'name':name}
        recipe=CATALOG['recipes'].get(entry['id']);schema=bool(recipe and w.TABLES[recipe['table']-1] in inv and set(recipe['values'])|{w.ID,w.PARENT}==set(inv[w.TABLES[recipe['table']-1]]))
        barber=bool(recipe and recipe['values'].get(w.CAT,0)&0xffffffff in BARBER_SLOTS)
        rows.append({**display,'owned':entry['spec'] in have,'supported':schema and not barber,
                     'reason':'Change this style at the barber in game' if barber else '' if schema else 'Reference only: no compatible recorded entry'})
    return {'character':character,'entries':rows,'ownedCount':len(children),'uniqueOwned':len(have),'catalogueEntries':len(ENTRIES),'namedReferenceEntries':CATALOG['namedReferenceEntries'],'recordedRecipes':len(CATALOG['recipes']),'inventoryProblem':problem,'experimental':True}

def add(data,character,ids,repair=False):
    if not isinstance(ids,list) or not 1<=len(ids)<=100 or any(not isinstance(x,str) for x in ids) or len(set(ids))!=len(ids):raise ValueError('Select 1–100 distinct catalogue items')
    return _add(data,character,ids,repair)

def add_all(data,character,repair=False):
    """Every supported garment this character does not own yet, in one pass (Unlock all clothing)."""
    ids=[e['id'] for e in read(data,character)['entries'] if e['supported'] and not e['owned']]
    if not ids:raise ValueError('Every supported garment is already owned; nothing changed')
    return _add(data,character,ids,repair)

def _add(data,character,ids,repair=False):
    if not ids or any(not isinstance(x,str) for x in ids) or len(set(ids))!=len(ids):raise ValueError('Select distinct catalogue items')
    choices={e['id']:e for e in read(data,character)['entries']}
    if any(x not in choices or not choices[x]['supported'] or choices[x]['owned'] for x in ids):raise ValueError('An item is already owned or has no compatible recorded recipe; reload the catalogue')
    save,invs,index,inv,ward,_=inventory(data,character);other=copy.deepcopy(invs[:index]+invs[index+1:]);before={r['data'][w.ID]:copy.deepcopy(r) for r in w.check(inv)}
    rows,order,reg=c._walk(inv,repair=repair);wardid=ward['data'][w.ID]
    if wardid not in reg:raise ValueError('Wardrobe is missing from parent register')
    parent=reg.index(wardid);insert=order.index((ward['position']<<4)|ward['table'])+1;bytoken={(r['position']<<4)|r['table']:r for r in rows};descendants={wardid}
    while insert<len(order):
        row=bytoken[order[insert]]
        if reg[row['data'][w.PARENT]] not in descendants:break
        descendants.add(row['data'][w.ID]);insert+=1
    used=w._all_ids(invs);tokens=[]
    for key in ids:
        recipe=CATALOG['recipes'][key];table=w.TABLES[recipe['table']-1];values=copy.deepcopy(recipe['values']);values[w.ID]=allocate(used);values[w.PARENT]=parent
        if values[w.SPEC]&0xffffffff!=choices[key]['spec'] or set(values)!=set(inv[table]):raise ValueError('Recorded recipe/schema mismatch')
        position=len(w.optional(inv[table][w.ID]))
        for field,value in values.items():w.arr(inv[table][field]).append(value)
        tokens.append((position<<4)|recipe['table'])
    order[insert:insert]=tokens;c._walk(inv)
    afterrows={r['data'][w.ID]:r for r in w.check(inv)}
    if any(afterrows.get(uid)!=row for uid,row in before.items()):raise ValueError('An existing inventory row changed')
    if invs[:index]+invs[index+1:]!=other:raise ValueError('Another inventory changed')
    result=save.to_bytes()
    for rec in __import__('save_blocks').records(data):
        if rec[0]!=save.records[save.block_no][0] and c.block(result,rec[0])!=c.block(data,rec[0]):raise ValueError('An unrelated block changed')
    check=read(result,character)
    if not all(next(e for e in check['entries'] if e['id']==key)['owned'] for key in ids):raise ValueError('Added clothing did not read back')
    return result,{'character':character,'itemsAdded':len(ids),'items':[choices[k]['name'] for k in ids][:100],'outfitsPreserved':True,'otherCharactersPreserved':True,'experimental':True,'gameTested':False}
