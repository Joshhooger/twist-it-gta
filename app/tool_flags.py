"""Experimental 0 -> 2 tool flags; keeps every other value and block unchanged."""
import json
from clothing import _joaat,_number
from save_blocks import block,replace
from weapons import arr,dumps

TOOLS={_joaat(n):n for n in ('tool_tracker_jammer','tool_plate_changer','tool_lockpick','tool_bolt_cutters')}
TOOLS.update({0xad4c3faf:'Unmapped tool AD4C3FAF',0x00829e1b:'Unmapped tool 00829E1B',0xddfaae18:'Unmapped tool DDFAAE18'})
BLOCKS=(0x6df5d2cf,0x7f587594)

def tables(value):
    if isinstance(value,dict):
        if '$0xc17a88eb' in value and '$0xd681b464' in value:yield value
        for child in value.values():yield from tables(child)
    elif isinstance(value,list):
        for child in value:yield from tables(child)

def read(data):
    out=[]
    for code in BLOCKS:
        for table in tables(json.loads(block(data,code))):
            ids=arr(table['$0xc17a88eb']);values=arr(table['$0xd681b464'])
            if len(ids)!=len(values):raise ValueError('Tool arrays differ in length')
            for ident,value in zip(ids,values):
                key=_number(ident)
                if key in TOOLS:out.append({'block':'%08x'%code,'tool':TOOLS[key],'value':value})
    return {'tools':out,'experimental':True}

def grant(data):
    changes={};count=0
    for code in BLOCKS:
        raw=block(data,code);obj=json.loads(raw)
        if dumps(obj)!=raw:raise ValueError('Tool block does not round-trip exactly')
        n=0
        for table in tables(obj):
            ids=arr(table['$0xc17a88eb']);values=arr(table['$0xd681b464'])
            if len(ids)!=len(values):raise ValueError('Tool arrays differ in length')
            for i,ident in enumerate(ids):
                if _number(ident) in TOOLS and values[i]==0:values[i]=2;n+=1
        if n:changes[code]=dumps(obj);count+=n
    if not count:raise ValueError('No ungranted matching tool flags found')
    result=replace(data,changes)
    if any(t['value']==0 for t in read(result)['tools']):raise ValueError('Tool flags failed read-back')
    return result,{'flagsChanged':count,'experimental':True,'inGameToolsConfirmed':False}
