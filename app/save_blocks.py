"""Bounded raw block replacement; preserves duplicate JSON keys and unrelated bytes."""
import struct,json
from gta6_money import _check_header

def records(data):
    _check_header(data)
    nc,ns=struct.unpack_from('<II',data,8)
    return [list(struct.unpack_from('<5I',data,16+20*i)) for i in range(nc+ns)]

def block(data,code):
    hits=[r for r in records(data) if r[0]==code]
    if len(hits)!=1:raise ValueError('Expected one save block %08x'%code)
    r=hits[0];return data[r[3]:r[3]+r[4]]

def replace(data,changes):
    recs=records(data);out=bytearray(data);new=[r[:] for r in recs]
    if not set(changes)<=set(r[0] for r in recs):raise ValueError('Missing block')
    for i in sorted(range(len(recs)),key=lambda i:recs[i][3],reverse=True):
        r=recs[i]
        if r[0] not in changes:continue
        payload=changes[r[0]];json.loads(payload)
        delta=len(payload)-r[4];out[r[3]:r[3]+r[4]]=payload
        for j,n in enumerate(new):
            if j==i:n[4]+=delta
            elif recs[j][3]>r[3]:n[3]+=delta
    for i,r in enumerate(new):struct.pack_into('<5I',out,16+20*i,*r)
    result=bytes(out);_check_header(result)
    for r in recs:
        expected=changes.get(r[0],data[r[3]:r[3]+r[4]])
        if block(result,r[0])!=expected:raise ValueError('Unrelated save block changed')
    return result
