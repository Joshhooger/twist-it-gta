"""Character looks (model swaps) from donor saves.

A look is a donor's whole appearance entry for one character (block 0x9653b39d). Applying it
replaces that character's entry with the donor's, then puts back the target's own 11 saved-outfit
groups so the player's outfits are kept. Tested in game (Dec 2026): Vicki + Red hulk applied
together, and Mandy and Andy applied to Lucia alone (Jason untouched).
The barber refuses to work when a character has more than one inventory row in a barber slot,
so those slots are tidied to one row each (the equipped row is kept). The hair shown also comes from
these rows: a hair-style row overrides the look's own hair (Vicki's buns need no style row and her
colour row), so the changed character's barber rows are set to the donor's: rows the donor has no row
for are removed, the rest hold the donor's item."""
import json,os
import clothing as c
from save_blocks import block,replace,records

LIBRARY=os.path.join(os.path.dirname(os.path.abspath(__file__)),'looks-library.json')
BARBER={0x68146fbf:'hair style',0xc428c925:'hair colour',0x1eeeb258:'beard',0x104ddb0a:'beard colour',0xda736954:'chest hair'}

def _library():
    with open(LIBRARY,encoding='utf-8') as f:return json.load(f)

def _tested(lib,chosen):
    ids=sorted(v for v in chosen.values() if v)
    return any(sorted(t)==ids for t in lib.get('tested',[]))

def read(data):
    lib=_library();c._groups(block(data,c.APPEARANCE),c.ACTORS['lucia'])
    looks=[{k:e[k] for k in ('id','character','name','description','set')} for e in lib['looks']]
    for entry, public in zip(lib['looks'], looks):
        public['kind'] = entry.get('kind', 'full')
    return {'looks':looks,'tested':lib.get('tested',[]),'barber':barber_rows(data),
            'note':'Test status is shown for the selected combination. Some looks require loading another save and returning.'}

def _actor_span(raw,actor):
    root,_=c.P(raw).val(0)
    nodes=c.get(c.get(c.get(root,'$0x7a47cb05')[3],'$0x9653b39d')[3],'$0x32fe6867')[3]
    hits=[(s,e) for s,e,n in nodes[1] if c.u(raw,(c.get(n,'$key')[1],c.get(n,'$key')[2]))==actor]
    if len(hits)!=1:raise ValueError('Character appearance entry not found')
    return hits[0]

def _with_outfits(donor_text,target_raw,actor):
    """Donor's entry for this character with the target's own saved-outfit groups put back."""
    d=donor_text.encode();wrapped=b'{"$0x7a47cb05":{"$0x9653b39d":{"$0x32fe6867":['+d+b']}}}'
    dg=c._groups(wrapped,actor);tg=c._groups(target_raw,actor)
    for i in c.OUTFIT_SLOTS:
        if dg[i]['key']!=tg[i]['key']:raise ValueError('Outfit group layout differs; nothing changed')
    out=wrapped
    for i in sorted(c.OUTFIT_SLOTS,key=lambda i:dg[i]['start'],reverse=True):
        out=out[:dg[i]['start']]+target_raw[tg[i]['start']:tg[i]['end']]+out[dg[i]['end']:]
    head=len(b'{"$0x7a47cb05":{"$0x9653b39d":{"$0x32fe6867":[');return out[head:-4]

def barber_rows(data):
    import clothing_catalog as cc,weapons as w
    out={}
    for who in ('lucia','jason'):
        _,_,_,inv,ward,children=cc.inventory(data,who)
        out[who]={name:sum(1 for r in children if r['data'][w.CAT]&0xffffffff==s) for s,name in BARBER.items()}
    return out

def tidy_barber(data,characters):
    """One inventory row per barber slot for each named character; returns (data, removed)."""
    import gta6_money as money,clothing_catalog as cc,weapons as w
    save=money.Save(data);removed=[]
    for who in characters:
        _,_,idx,inv,ward,children=cc.inventory(data,who)
        I=save.inventories[idx];t=I.raw[money.MONEY_TABLE];A=lambda k:money._arr(t[k])
        slot,item,flag,parent=A(w.CAT),A(w.SPEC),A('$0x63b44f39'),A(w.PARENT)
        reg=money._arr(I.raw[w.REG]);wid=ward['data'][w.ID];bad=[]
        for s,name in BARBER.items():
            rows=[r for r in range(len(slot)) if int(slot[r])&0xffffffff==s and 0<=parent[r]<len(reg) and reg[parent[r]]==wid]
            if len(rows)<2:continue
            eq=[r for r in rows if flag[r] is True];keep=eq[0] if len(eq)==1 else rows[-1]
            flag[keep]=False;bad+=[r for r in rows if r!=keep]
            removed.append({'character':who,'slot':name,'removed':len(rows)-1})
        if bad:I._remove_positions(set(bad))
    return (save.to_bytes() if removed else data),removed

def _apply_hair(data,who,recipe):
    """Use captured barber rows, including deliberately absent hairstyle overrides."""
    import copy,clothing_catalog as cc,weapons as w,car_care as care
    slots={0x68146fbf,0xc428c925}
    save,invs,index,inv,ward,children=cc.inventory(data,who)
    other=copy.deepcopy(invs[:index]+invs[index+1:])
    old={r['data'][w.ID]:copy.deepcopy(r['data']) for r in w.rows(inv)
         if r not in children or r['data'][w.CAT]&0xffffffff not in slots}
    if any(r['table']!=1 for r in children if r['data'][w.CAT]&0xffffffff in slots):
        raise ValueError('Unsupported hair table; nothing changed')
    if len(recipe)>2 or len({r[w.CAT]&0xffffffff for r in recipe})!=len(recipe) or any(r[w.CAT]&0xffffffff not in slots for r in recipe):
        raise ValueError('Invalid captured hair recipe')
    bad={r['position'] for r in children if r['data'][w.CAT]&0xffffffff in slots}
    if bad:save.inventories[index]._remove_positions(bad)
    used=w._all_ids(invs)
    for row in recipe:care._insert_child(inv,ward['data'][w.ID],w.TABLES[0],row,used)
    w.check(inv);c._walk(inv)
    now={r['data'][w.ID]:r['data'] for r in w.rows(inv)}
    if any(now.get(uid)!=row for uid,row in old.items()) or invs[:index]+invs[index+1:]!=other:
        raise ValueError('Unrelated inventory changed; nothing changed')
    after=save.to_bytes()
    _,_,_,_,_,children=cc.inventory(after,who)
    actual=[{k:v for k,v in r['data'].items() if k not in (w.ID,w.PARENT)} for r in children if r['data'][w.CAT]&0xffffffff in slots]
    if sorted(actual,key=lambda r:r[w.CAT])!=sorted(recipe,key=lambda r:r[w.CAT]):
        raise ValueError('Hair did not read back; nothing changed')
    return after

def set_barber(data,who,donor):
    """Make one character's barber rows match the donor's {slot name: item hex or None}."""
    import gta6_money as money,clothing_catalog as cc,weapons as w,car_care
    save=money.Save(data);_,_,idx,inv,ward,children=cc.inventory(data,who)
    I=save.inventories[idx];t=I.raw[money.MONEY_TABLE];A=lambda k:money._arr(t[k])
    slot,item,flag,parent=A(w.CAT),A(w.SPEC),A('$0x63b44f39'),A(w.PARENT)
    reg=money._arr(I.raw[w.REG]);wid=ward['data'][w.ID];bad=[];add=[];log=[]
    for s_,name in BARBER.items():
        want=donor.get(name)
        rows=[r for r in range(len(slot)) if int(slot[r])&0xffffffff==s_ and 0<=parent[r]<len(reg) and reg[parent[r]]==wid]
        if want is None:
            if rows:bad+=rows;log.append({'character':who,'slot':name,'removed':len(rows)})
            continue
        want=int(want,16)
        if not rows:add.append((s_,want));log.append({'character':who,'slot':name,'added':'%08x'%want});continue
        eq=[r for r in rows if flag[r] is True];keep=eq[0] if len(eq)==1 else rows[-1]
        if int(item[keep])&0xffffffff!=want:item[keep]=car_care._store(item,want);log.append({'character':who,'slot':name,'set':'%08x'%want})
        if len(rows)>1:bad+=[r for r in rows if r!=keep];log.append({'character':who,'slot':name,'removed':len(rows)-1})
    if bad:I._remove_positions(set(bad))
    if add:
        invs=save.block[money.K_ROOT][money.K_PARENT][money.K_INVENTORIES];used=w._all_ids(invs)
        for s_,want in add:car_care._insert_child(I.raw,wid,car_care.MAIN,{w.SPEC:want,w.CAT:s_,car_care.QTY:1,car_care.FLAG:True},used)
    return (save.to_bytes() if log else data),log

def apply(data,lucia=None,jason=None):
    lib=_library();byid={e['id']:e for e in lib['looks']};chosen={'lucia':lucia,'jason':jason}
    if not lucia and not jason:raise ValueError('Choose a look for Lucia, Jason or both')
    for who,ident in chosen.items():
        if ident and (ident not in byid or byid[ident]['character']!=who):raise ValueError('Unknown look for '+who.title())
    raw=block(data,c.APPEARANCE);new=raw
    spans=[]
    for who,ident in chosen.items():
        if not ident:continue
        actor=c.ACTORS[who];s,e=_actor_span(raw,actor)
        spans.append((s,e,_with_outfits(byid[ident]['actor'],raw,actor)))
    for s,e,text in sorted(spans,reverse=True):new=new[:s]+text+new[e:]
    json.loads(new);after=replace(data,{c.APPEARANCE:new});c.read(after)
    nr=block(after,c.APPEARANCE)
    for who,ident in chosen.items():
        actor=c.ACTORS[who];og=c._groups(raw,actor);ng=c._groups(nr,actor)
        for i in c.OUTFIT_SLOTS:
            if nr[ng[i]['start']:ng[i]['end']]!=raw[og[i]['start']:og[i]['end']]:raise ValueError('Saved outfits did not read back; nothing changed')
        if not ident and nr[slice(*_actor_span(nr,actor))]!=raw[slice(*_actor_span(raw,actor))]:raise ValueError('Unchosen character changed; nothing changed')
    for who,ident in chosen.items():
        if ident and 'barberHair' in byid[ident]:after=_apply_hair(after,who,byid[ident]['barberHair'])
    tidied=[]
    for who,ident in chosen.items():
        if ident:after,lg=set_barber(after,who,byid[ident].get('barber') or {});tidied+=lg
    allowed={c.APPEARANCE,0xd3f59a5e}
    for r in records(data):
        if r[0] not in allowed and block(after,r[0])!=block(data,r[0]):raise ValueError('Unrelated block changed; nothing changed')
    return after,{'lucia':byid[lucia]['name'] if lucia else None,'jason':byid[jason]['name'] if jason else None,
                  'tested':_tested(lib,chosen),'barberTidied':tidied,'outfitsKept':True,
                  'note':'Tested combination' if _tested(lib,chosen) else 'Untested: check in game before relying on it'}
