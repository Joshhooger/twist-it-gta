"""Bounded ammo/variant repairs, based on Save Garage by NotHGM.

GPL-3.0; see LICENSE and unchanged NOTICE. Rules reviewed at upstream
dcdb5efa49f12a928abc99b80f22f10319478c39 engine/ammo.py and weaponunlocks.py.
Uses Twist It's graph writer and marked IDs, not upstream GUID allocation.
"""
import copy, json
from pathlib import Path
import weapons as w
from save_blocks import block, replace, records
from provenance import allocate

INV = 0xd3f59a5e
# Stun ammo uses this same table/slot/character-root shape in game-written rows.
ORDINARY = ('pistol','revolver','smg','rifle','shotgun','sniper','marksman','mg','minigun','sporting','special_stun')

def typed(value,kind):
    if not isinstance(value,dict) or value.get('$content')!=kind:raise ValueError('Unknown packed unlock array type')
    data=value.get('$data',[])
    if not isinstance(data,list):raise ValueError('Unknown packed unlock array data')
    return data

def inventory(data):
    raw=block(data,INV);obj=json.loads(raw)
    if w.dumps(obj)!=raw:raise ValueError('Inventory does not round-trip exactly; nothing changed')
    return obj,obj['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']

def add_missing_ammo(data, characters=(0,1)):
    import ammo
    if not isinstance(characters,(tuple,list)) or not characters or any(type(c) is not int or c not in (0,1) for c in characters):raise ValueError('Choose Lucia or Jason')
    obj,invs=inventory(data);original=copy.deepcopy(invs);used=w._all_ids(invs);report=[]
    for ci in sorted(set(characters)):
        inv=invs[ci];rs=w.check(inv)
        roots=[r for r in rs if r['table']==5 and w.ident(r)==(5,w.CHAR_SPEC,w.ROLE_CHAR[ci])]
        if len(roots)!=1:raise ValueError('Expected one character root')
        root=roots[0]['data'][w.ID];reg=w.arr(inv[w.REG]);table=inv[w.TABLES[0]]
        import gta6_money as money
        if set(table)!={money.F_ID1,money.F_TYPE,money.F_ID2,money.F_ID3,money.F_VALUE,money.F_FLAG}:raise ValueError('Unknown ammo row layout')
        qty,eq=money.F_VALUE,money.F_FLAG
        present=set()
        for r in rs:
            row=r['data'];kind=ammo.ITEMS.get(row[w.SPEC]&0xffffffff)
            if kind not in ORDINARY or (row[w.CAT]&0xffffffff)!=ammo.SLOT:continue
            if r['table']!=1 or reg[row[w.PARENT]]!=root or kind in present:raise ValueError('Unexpected ordinary ammo row layout')
            present.add(kind)
        if root not in reg:reg.append(root)
        parent=reg.index(root)
        for kind in ORDINARY:
            if kind in present:continue
            row={w.ID:allocate(used),w.PARENT:parent,w.SPEC:ammo.joaat('ammo_'+kind),w.CAT:ammo.SLOT,qty:ammo.FULL[kind],eq:False}
            position=len(w.arr(table[w.ID]))
            if position>0x7ffffff:raise ValueError('Ammo item index overflow')
            for k in table:w.arr(table[k]).append(row[k])
            w.arr(inv[w.INDEX]).append((position<<4)|1)
            report.append({'who':w.NAMES[ci],'type':kind,'value':ammo.FULL[kind]})
        final=w.check(inv)
        old=w.rows(original[ci])
        old_by_id={r['data'][w.ID]:r for r in old};new_by_id={r['data'][w.ID]:r for r in final}
        if any(new_by_id.get(k)!=r for k,r in old_by_id.items()):raise ValueError('An existing inventory row changed')
    if any(invs[i]!=original[i] for i in range(len(invs)) if i not in characters):raise ValueError('Unselected inventory changed')
    if not report:return data,[]
    out=replace(data,{INV:w.dumps(obj)});_,readback=inventory(out)
    if readback!=invs:raise ValueError('Ammo rows failed read-back')
    return out,report

def repair_variants(data):
    _,invs=inventory(data)
    known={int(k,16) for k in json.loads((Path(__file__).parent/'variant-kit-ids.json').read_text(encoding='utf-8'))['nonBaseVariantKits']};owned=set()
    for inv in invs[:2]:owned.update(r['data'][w.SPEC]&0xffffffff for r in w.check(inv))
    owned&=known
    changes={};seen=set();fixed=[];listed=set()
    for rec in records(data):
        code=rec[0];raw=data[rec[3]:rec[3]+rec[4]]
        if b'"$0xc17a88eb"' not in raw and b'"$0xd681b464"' not in raw:continue
        obj=json.loads(raw)
        if w.dumps(obj)!=raw:raise ValueError('Unlock list does not round-trip exactly')
        try:payload=obj['$0x7a47cb05']['$0x%08x'%code];ids=typed(payload['$0xc17a88eb'],'int_array');states=typed(payload['$0xd681b464'],'char_array')
        except (KeyError,TypeError):raise ValueError('Unknown packed unlock layout')
        if len(ids)!=len(states):raise ValueError('Uneven packed unlock columns')
        n=0
        for i,(key,state) in enumerate(zip(ids,states)):
            if type(key) is not int or not -0x80000000<=key<=0xffffffff or type(state) is not int or not 0<=state<=255:raise ValueError('Invalid packed unlock value')
            key&=0xffffffff
            if key in seen:raise ValueError('Duplicate packed unlock ID')
            seen.add(key)
            if key in owned:
                listed.add(key);new=state|15
                if new!=state:states[i]=new;n+=1;fixed.append({'id':'0x%08x'%key,'from':state,'to':new})
        if n:changes[code]=w.dumps(obj)
    out=replace(data,changes) if changes else data
    for code,payload in changes.items():
        if block(out,code)!=payload:raise ValueError('Variant unlock failed read-back')
    return out,{'variantsFixed':len(fixed),'changes':fixed,'unlisted':['0x%08x'%k for k in sorted(owned-listed)]}
