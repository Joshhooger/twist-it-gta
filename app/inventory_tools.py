"""Give captured tool subtrees to the selected character; never substitute acquired stats."""
from pathlib import Path
import copy, json
import gta6_money as m
import weapons as w
import car_care as cc
from clothing import _walk
from save_blocks import block, records, replace
import tool_flags

LIB=json.loads((Path(__file__).with_name('tools-library.json')).read_text(encoding='utf-8'))
TOOLS={x['key']:x for x in LIB['tools']}
CHARACTERS={'lucia':0,'jason':1}

def context(inv, ci, recipe):
    rows, _, reg=_walk(inv)
    roots=[r for r in rows if r['table']==5 and r['data'][w.SPEC]&0xffffffff==w.CHAR_SPEC and r['data'][w.CAT]&0xffffffff==w.ROLE_CHAR[ci]]
    if len(roots)!=1:raise ValueError('Character root not found uniquely')
    parent=roots[0]['data'][w.ID]
    if recipe['rows'][0]['parent']=='container':
        containers=[r for r in rows if w.ident(r)==w.CONTAINER and reg[r['data'][w.PARENT]]==parent]
        if len(containers)!=1:raise ValueError('Owned weapon container not found uniquely')
        parent=containers[0]['data'][w.ID]
    for row in recipe['rows']:
        table=inv.get(w.TABLES[row['table']-1])
        if not isinstance(table,dict) or set(table)!=set(row['values'])|{w.ID,w.PARENT}:raise ValueError('Tool recipe does not match this inventory schema')
    return rows,reg,parent

def state(inv, ci, tool):
    recipe=LIB['recipes'][tool['key']+':'+str(ci)]
    try:
        rows,reg,parent=context(inv,ci,recipe)
        matching=[r for r in rows if r['data'][w.SPEC]&0xffffffff in tool['equivalentSpecs']]
        owned=[r for r in matching if reg[r['data'][w.PARENT]]==parent and r['data'][w.CAT]&0xffffffff==recipe['rows'][0]['values'][w.CAT]&0xffffffff and r['data'].get('$0xe3fead7a',0)>0]
        if matching and not owned:raise ValueError('Existing item has a different parent, slot or quantity; inspect it before adding')
        return {'owned':bool(owned),'canGive':not owned,'reason':'','variants':len(owned)}
    except (ValueError,KeyError,IndexError,TypeError) as e:
        return {'owned':False,'canGive':False,'reason':str(e),'variants':0}

def _unlock(data, keys):
    """Set the game's own unlock value for tools whose flag is still 0 (values seen in game-written saves)."""
    want={TOOLS[k]['spec']:TOOLS[k]['unlockFlag'] for k in keys if 'unlockFlag' in TOOLS[k]}
    changes={};changed=[]
    if not want:return data,changes,changed
    for code in tool_flags.BLOCKS:
        raw=block(data,code);obj=json.loads(raw)
        if w.dumps(obj)!=raw:raise ValueError('Tool unlock block does not round-trip exactly')
        n=0
        for table in tool_flags.tables(obj):
            ids=w.arr(table['$0xc17a88eb']);values=w.arr(table['$0xd681b464'])
            if len(ids)!=len(values):raise ValueError('Tool unlock arrays differ in length')
            for i,ident in enumerate(ids):
                spec=tool_flags._number(ident)&0xffffffff
                if spec in want and values[i]==0:values[i]=want[spec];n+=1;changed.append(spec)
        if n:changes[code]=w.dumps(obj)
    return (replace(data,changes) if changes else data),changes,changed

def read(data):
    save=m.Save(data);chars=[]
    for key,ci in CHARACTERS.items():
        inv=save.inventories.get(ci)
        tools=[{**t,**(state(inv.raw,ci,t) if inv else {'owned':False,'canGive':False,'reason':'Character inventory not present','variants':0})} for t in TOOLS.values()]
        chars.append({'key':key,'name':w.NAMES[ci],'tools':tools})
    return {'characters':chars,'experimental':True,'changesUnlockFlags':False}

def give(data, character, keys):
    if character not in (*CHARACTERS,'both'):raise ValueError('Choose Lucia, Jason or both')
    if not isinstance(keys,list) or not keys or len(keys)>len(TOOLS) or any(not isinstance(k,str) or k not in TOOLS for k in keys) or len(keys)!=len(set(keys)):raise ValueError('Choose known tool items')
    save=m.Save(data);invs=save.block[m.K_ROOT][m.K_PARENT][m.K_INVENTORIES]
    cis=[0,1] if character=='both' else [CHARACTERS[character]]
    used=w._all_ids(invs);before=copy.deepcopy(invs);added=[];retained=[]
    # Validate every requested item before staging anything. A bulk action cannot
    # quietly give a subset if a requested missing item has an unsupported parent.
    for ci in cis:
        if ci>=len(invs):raise ValueError('Character inventory not present')
        for key in keys:
            s=state(invs[ci],ci,TOOLS[key])
            if s['reason']:raise ValueError(w.NAMES[ci]+' / '+TOOLS[key]['label']+': '+s['reason'])
    for ci in cis:
        inv=invs[ci]
        for key in keys:
            tool=TOOLS[key];recipe=LIB['recipes'][key+':'+str(ci)]
            if state(inv,ci,tool)['owned']:retained.append(w.NAMES[ci]+' / '+tool['label']);continue
            _,_,parent=context(inv,ci,recipe);new=[]
            for row in recipe['rows']:
                pid=parent if isinstance(row['parent'],str) else new[row['parent']]
                ident=cc._insert_child(inv,pid,w.TABLES[row['table']-1],row['values'],used);new.append(ident)
            added.append(w.NAMES[ci]+' / '+tool['label'])
        final={r['data'][w.ID]:r['data'] for r in w.check(inv)}
        for row in w.rows(before[ci]):
            if final.get(row['data'][w.ID])!=row['data']:raise ValueError('An existing inventory row changed; nothing saved')
        _walk(inv)
    if not added:raise ValueError('Selected tools are already in inventory; nothing changed')
    if any(invs[i]!=v for i,v in enumerate(before) if i not in cis):raise ValueError('Another character inventory changed')
    out=save.to_bytes();code=save.records[save.block_no][0]
    out,flagBlocks,flagged=_unlock(out,keys)
    for rec in records(data):
        if rec[0]!=code and rec[0] not in flagBlocks and block(out,rec[0])!=block(data,rec[0]):raise ValueError('An unrelated save block changed')
    after=read(out)
    for ci in cis:
        if any(not t['owned'] for t in after['characters'][ci]['tools'] if t['key'] in keys):raise ValueError('Tool inventory read-back failed')
    labels={TOOLS[k]['spec']:TOOLS[k]['label'] for k in TOOLS}
    return out,{'added':added,'alreadyOwned':retained,'experimental':True,'unlockFlagsChanged':bool(flagged),'unlockFlagsSet':sorted({labels[x] for x in flagged}),'acquiredStatsChanged':False}
