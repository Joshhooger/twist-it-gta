"""Outfit byte-span parser ported from the supplied handoff; no outside editor dependency."""
import json,copy
from save_blocks import block,replace

APPEARANCE=0x9653b39d
ACTORS={'lucia':0xd058819f,'jason':0x072b3ff4}
# Saved outfits: 11 slots per character in the save's order (keys 563e915a 6d89bedc 880274e1 9c0b9d3b 9dc7a0b3
# a1205245 b8a05664 ca6379ea e251a9c6 fd375f91 fefd631d). The game's wardrobe lists at most 10 and never lists
# a1205245 (group 20), so nothing is written there. The outfit being worn is the group the character's
# ActiveOutfitSlot ($0x6a7e136d) points at; it is not a fixed group.
SLOTS=(8,12,15,17,19,22,23,25,29,30)
HIDDEN_SLOT=20
OUTFIT_SLOTS=tuple(sorted(SLOTS+(HIDDEN_SLOT,)))
ACTIVE_KEY='$0x6a7e136d'
LABELS={0x7ef06adb:'Colossus',0xbae85d3d:'Officer XXX',0x819df5f2:'Diver',0x214a3550:'Diver',0xa1c4c511:'Everyday Casual',0x59d2b6b9:'Leonida Woman',0xbc77fc9b:'Fishing Gear',0xd54c587f:'SWAT',0x473dc3de:'Football',0xe4cdbfa1:'Nudist 2'}
OBSERVED_LABELS={'lucia':{0x1d4c359d:'Loungewear',0x421300d2:'Beach',0x42153f8b:'Minimalist',0x4ea07f02:'Underwear',0x7332ab2e:'Party',0x7e756dca:'Work'},'jason':{0x58025cd5:'Hiker'}}
WS = b' \t\r\n'

class P:
    def __init__(s, b): s.b = b
    def ws(s, i):
        while s.b[i] in WS: i += 1
        return i
    def val(s, i):
        i = s.ws(i); c = s.b[i]
        if c == 0x7b:  # {
            items = []; i = s.ws(i + 1)
            if s.b[i] == 0x7d: return ('o', items), i + 1
            while True:
                k, i = s.string(s.ws(i)); i = s.ws(i); assert s.b[i] == 0x3a
                vs = s.ws(i + 1); v, i = s.val(vs); items.append((k, vs, i, v)); i = s.ws(i)
                if s.b[i] == 0x2c: i += 1; continue
                assert s.b[i] == 0x7d; return ('o', items), i + 1
        if c == 0x5b:
            items = []; i = s.ws(i + 1)
            if s.b[i] == 0x5d: return ('a', items), i + 1
            while True:
                vs = s.ws(i); v, i = s.val(vs); items.append((vs, i, v)); i = s.ws(i)
                if s.b[i] == 0x2c: i += 1; continue
                assert s.b[i] == 0x5d; return ('a', items), i + 1
        if c == 0x22:
            st, e = s.string(i); return ('s', st), e
        j = i
        while s.b[j] not in b',]} \t\r\n': j += 1
        return ('n', s.b[i:j]), j
    def string(s, i):
        assert s.b[i] == 0x22; j = i + 1
        while s.b[j] != 0x22:
            j += 2 if s.b[j] == 0x5c else 1
        return s.b[i + 1:j].decode(), j + 1

def get(node, key):
    hits = [x for x in node[1] if x[0] == key]
    assert len(hits) == 1, (key, len(hits)); return hits[0]

def u(b, span):
    v = json.loads(b[span[0]:span[1]])
    if isinstance(v, dict): v = v['$data']
    if isinstance(v, str): return int(v, 16)
    return v & 0xffffffff

def outfit_groups(raw):
    """{actor key: {group key: (start, end, ce95)}} for groups with non-zero label."""
    root, _ = P(raw).val(0)
    n = get(get(get(root, '$0x7a47cb05')[3], '$0x9653b39d')[3], '$0x32fe6867')[3]
    out = {}
    for (as_, ae, a) in n[1]:
        ak = get(a, '$key'); akey = u(raw, (ak[1], ak[2]))
        gs = get(a, '$0x05d6ce7c')[3]; d = {}
        for (gs_, ge, g) in gs[1]:
            gk = get(g, '$key'); ce = get(g, '$0xce95106e')
            lab = u(raw, (ce[1], ce[2]))
            d[u(raw, (gk[1], gk[2]))] = (gs_, ge, lab)
        out[akey] = d
    return out

def splice(target_raw, donor_raw):
    D = outfit_groups(donor_raw); T = outfit_groups(target_raw)
    reps = []; log = []
    for ak, dg in D.items():
        for gk, (s, e, lab) in dg.items():
            if not lab: continue
            ts, te, tlab = T[ak][gk]
            pass
            new = donor_raw[s:e]
            if target_raw[ts:te] != new: reps.append((ts, te, new)); log.append((ak, gk, tlab, lab))
    out = bytearray(target_raw)
    for ts, te, new in sorted(reps, reverse=True): out[ts:te] = new
    return bytes(out), log


def _actors(raw):
    root,_=P(raw).val(0)
    nodes=get(get(get(root,'$0x7a47cb05')[3],'$0x9653b39d')[3],'$0x32fe6867')[3]
    result={}
    for _,_,actor in nodes[1]:
        key=get(actor,'$key');ident=u(raw,(key[1],key[2]))
        if ident in result:raise ValueError('Duplicate appearance actor')
        result[ident]=actor
    return result


def _groups(raw,actor):
    entries=get(_actors(raw)[actor],'$0x05d6ce7c')[3][1]
    if len(entries)!=31:raise ValueError('Unknown clothing group layout; nothing changed')
    result=[];seen=set()
    for start,end,node in entries:
        key=get(node,'$key');label=get(node,'$0xce95106e')
        group=u(raw,(key[1],key[2]));lab=u(raw,(label[1],label[2]))
        if group in seen:raise ValueError('Duplicate clothing group')
        seen.add(group);result.append({'key':group,'label':lab,'start':start,'end':end,'node':node})
    return result


def active_group(raw,actor):
    """Key of the outfit group this character is wearing (ActiveOutfitSlot), or None."""
    node=_actors(raw)[actor];hits=[x for x in node[1] if x[0]==ACTIVE_KEY]
    return u(raw,(hits[0][1],hits[0][2])) if hits else None


def read(data):
    raw=block(data,APPEARANCE);characters=[]
    for name,actor in ACTORS.items():
        groups=_groups(raw,actor);slots=[]
        for i in SLOTS:
            g=groups[i];pieces=get(g['node'],'$0xfb5bb20d')[3][1]
            slots.append({'group':str(g['key']),'slot':i,'label':g['label'],'name':OBSERVED_LABELS.get(name,{}).get(g['label']) or LABELS.get(g['label'],('Outfit %08X'%g['label']) if g['label'] else 'Empty slot'),'pieces':len(pieces)})
        h=groups[HIDDEN_SLOT];hp=get(h['node'],'$0xfb5bb20d')[3][1]
        hidden={'group':str(h['key']),'slot':HIDDEN_SLOT,'label':h['label'],'pieces':len(hp),'note':'The game never lists this slot'} if (h['label'] or hp) else None
        characters.append({'key':name,'name':name.title(),'slots':slots,'hiddenSlot':hidden})
    return {'characters':characters,'missingGarmentRule':'experimental; not automatically granting garments'}


def copy_outfit(data,donor,character,target_group,donor_group):
    if character not in ACTORS:raise ValueError('Choose Lucia or Jason')
    actor=ACTORS[character];traw=block(data,APPEARANCE);draw=block(donor,APPEARANCE)
    tg=_groups(traw,actor);dg=_groups(draw,actor)
    worn=active_group(traw,actor)
    targets=[tg[i] for i in SLOTS if tg[i]['key']==int(target_group) and tg[i]['key']!=worn]
    sources=[dg[i] for i in SLOTS if dg[i]['key']==int(donor_group) and dg[i]['label']]
    if len(targets)!=1 or len(sources)!=1:raise ValueError('Choose an outfit and a valid target slot')
    t,d=targets[0],sources[0];dk=get(d['node'],'$key');tk=get(t['node'],'$key')
    copied=draw[d['start']:dk[1]]+traw[tk[1]:tk[2]]+draw[dk[2]:d['end']]
    new=traw[:t['start']]+copied+traw[t['end']:]
    result=replace(data,{APPEARANCE:new});read(result)
    after=_groups(block(result,APPEARANCE),actor)
    chosen=next(g for g in after if g['key']==t['key'])
    if new[chosen['start']:chosen['end']]!=copied:raise ValueError('Outfit did not read back')
    return result,{'character':character,'replaced':LABELS.get(t['label'],'Outfit %08X'%t['label']),'outfit':LABELS.get(d['label'],'Outfit %08X'%d['label']),'garmentsAutomaticallyGranted':False}


def merge_ownership(data,donor):
    traw=block(data,APPEARANCE);draw=block(donor,APPEARANCE);changes=[];added=0
    for actor in ACTORS.values():
        targets=_groups(traw,actor);sources={g['key']:g for i,g in enumerate(_groups(draw,actor)) if i not in OUTFIT_SLOTS and not g['label']}
        for i,t in enumerate(targets):
            if i in OUTFIT_SLOTS or t['label'] or t['key'] not in sources:continue
            d=sources[t['key']];ta=get(t['node'],'$0xfb5bb20d');da=get(d['node'],'$0xfb5bb20d')
            def signature(raw,node):
                a=get(node,'$0x65121749');b=get(node,'$0x3eaddcd7')
                return u(raw,(a[1],a[2])),u(raw,(b[1],b[2]))
            have={signature(traw,n) for _,_,n in ta[3][1]};extra=[]
            for start,end,node in da[3][1]:
                key=signature(draw,node)
                if key not in have:extra.append(draw[start:end]);have.add(key)
            if extra:
                old=traw[ta[1]:ta[2]];new=old[:-1]+(b',' if ta[3][1] else b'')+b','.join(extra)+b']'
                changes.append((ta[1],ta[2],new));added+=len(extra)
    out=traw
    for start,end,value in sorted(changes,reverse=True):out=out[:start]+value+out[end:]
    return replace(data,{APPEARANCE:out}),added


def _number(v):
    if isinstance(v,dict):v=v['$data']
    return int(v,16) if isinstance(v,str) else v&0xffffffff


def _joaat(name):
    h=0
    for c in name.lower().encode():h=(h+c)&0xffffffff;h=(h+(h<<10))&0xffffffff;h^=h>>6
    h=(h+(h<<3))&0xffffffff;h^=h>>11
    return (h+(h<<15))&0xffffffff


def _walk(inv,repair=False):
    import weapons as w
    rows=w.check(inv);byid={r['data'][w.ID]:r for r in rows};reg=w.arr(inv[w.REG])
    bytoken={(r['position']<<4)|r['table']:r for r in rows}
    sequence=w.arr(inv[w.INDEX]);kids={};roots=[]
    for token in sequence:
        row=bytoken[token];ident=row['data'][w.ID];parent=reg[row['data'][w.PARENT]]
        if parent==ident:roots.append(token)
        else:kids.setdefault(parent,[]).append(token)
    expected=[];visiting=set()
    def visit(token):
        if token in visiting:raise ValueError('Inventory cycle')
        visiting.add(token);expected.append(token)
        for child in kids.get(bytoken[token]['data'][w.ID],[]):visit(child)
    for token in roots:visit(token)
    if len(expected)!=len(sequence) or len(set(expected))!=len(sequence):raise ValueError('Inventory walk has missing or duplicate rows')
    if expected!=sequence:
        if not repair:raise ValueError('Inventory preorder is already broken; enable experimental order repair or choose another slot')
        before={r['data'][w.ID]:copy.deepcopy(r['data']) for r in rows};remap={}
        for ti,table in enumerate(w.TABLES,1):
            if table not in inv:continue
            positions=[bytoken[token]['position'] for token in expected if token&15==ti]
            if not positions and not w.optional(inv[table].get(w.ID)):continue
            if sorted(positions)!=list(range(len(w.arr(inv[table][w.ID])))):raise ValueError('Repair would drop rows')
            for field,column in inv[table].items():
                values=w.arr(column);values[:]=[values[i] for i in positions]
            for new,old in enumerate(positions):remap[(old<<4)|ti]=(new<<4)|ti
        sequence[:]=[remap[token] for token in expected]
        verified,_,_=_walk(inv)
        if {r['data'][w.ID]:r['data'] for r in verified}!=before:raise ValueError('Repair changed row contents')
        return _walk(inv)
    return rows,sequence,reg


def add_clothing(data,donor,repair=False):
    """Merge ownership groups and direct wardrobe leaves; never replace outfit slots."""
    import gta6_money as m,weapons as w
    from provenance import allocate
    target=m.Save(data);source=m.Save(donor)
    invs=target.block[m.K_ROOT][m.K_PARENT][m.K_INVENTORIES]
    donors=source.block[m.K_ROOT][m.K_PARENT][m.K_INVENTORIES]
    used=w._all_ids(invs);report=[]
    for owner in (0xc0000002,0xc0000003):
        matches=[g for g in invs if _number(g.get('$0x3e226822',0))==owner]
        dm=[g for g in donors if _number(g.get('$0x3e226822',0))==owner]
        if len(matches)!=1 or len(dm)!=1:raise ValueError('Character wardrobe owner is ambiguous')
        inv,dinv=matches[0],dm[0];rows,order,reg=_walk(inv,repair=repair);drows,_,dreg=_walk(dinv,repair=repair)
        def wardrobe(rs):
            hits=[r for r in rs if r['data'][w.CAT]&0xffffffff==_joaat('slotid_wardrobe')]
            if len(hits)!=1:raise ValueError('Expected exactly one wardrobe container')
            return hits[0]
        ward=wardrobe(rows);dward=wardrobe(drows);wardid=ward['data'][w.ID];did=dward['data'][w.ID]
        def signature(row):return row['data'][w.SPEC]&0xffffffff,json.dumps(row['data'].get('$0x9dac6294'),sort_keys=True)
        have={signature(row) for row in rows if reg[row['data'][w.PARENT]]==wardid and row is not ward}
        donor_children=[row for row in drows if dreg[row['data'][w.PARENT]]==did and row is not dward]
        if any(row['data'][w.ID] in dreg for row in donor_children):raise ValueError('Donor garment has children; unsupported')
        if wardid not in reg:raise ValueError('Wardrobe missing from parent register')
        parent=reg.index(wardid);insert_at=order.index((ward['position']<<4)|ward['table'])+1
        bytoken={(row['position']<<4)|row['table']:row for row in rows};descendants={wardid}
        while insert_at<len(order):
            row=bytoken[order[insert_at]]
            if reg[row['data'][w.PARENT]] not in descendants:break
            descendants.add(row['data'][w.ID]);insert_at+=1
        added=[]
        for row in donor_children:
            key=signature(row)
            if key in have:continue
            table=w.TABLES[row['table']-1]
            if table not in inv or set(inv[table])!=set(dinv[table]):raise ValueError('Wardrobe table schemas differ; nothing changed')
            values=copy.deepcopy(row['data']);values[w.ID]=allocate(used);values[w.PARENT]=parent
            position=len(w.arr(inv[table][w.ID]))
            for field,value in values.items():w.arr(inv[table][field]).append(value)
            added.append((position<<4)|row['table']);have.add(key)
        order[insert_at:insert_at]=added;_walk(inv)
        report.append({'character':'Lucia' if owner==0xc0000002 else 'Jason','garmentsAdded':len(added)})
    after=target.to_bytes();after,owned=merge_ownership(after,donor)
    # Only these two blocks may change. Raw replacement verifies all others byte-for-byte.
    for r in __import__('save_blocks').records(data):
        if r[0] not in (APPEARANCE,target.records[target.block_no][0]) and block(after,r[0])!=block(data,r[0]):raise ValueError('Unrelated block changed')
    return after,{'characters':report,'ownershipItemsAdded':owned,'experimental':True,'outfitSlotsPreserved':True}


