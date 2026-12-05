"""Offline regression on a supplied decrypted ZIP. Does not modify the fixture."""
import sys,json,zipfile,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'app'))
import completion_lines as c
from save_blocks import block,records

assert c.RACE_GROUPS['vcgroup']==10 and len(c.VC_CONTENT)==len(set(c.VC_CONTENT))==10
fixture=Path(sys.argv[1]);original=hashlib.sha256(fixture.read_bytes()).hexdigest()
with zipfile.ZipFile(fixture) as z:
    member=next(n for n in z.namelist() if n.endswith('/SARC0000'))
    before=z.read(member)
out,report=c.apply(before,['races'])
assert not c._plan(out,{'races'})
q=c.Rows(out)
for group,count in c.RACE_GROUPS.items():
    rows=q.pick('racescompleted',item=lambda i,h,g=group:i==g,scope=lambda s,h:h==c.STORY)
    assert rows and all(r['value']>=count for r in rows)
rows=q.pick('racescompleted',item=lambda i,h:i and not i.endswith('group'),scope=lambda s,h:h==c.STORY)
assert len(rows)==41 and all(r['value']>=1 for r in rows)
def pools(value):
    if isinstance(value,dict):
        if '$0x86ed7191' in value:return value['$0x86ed7191']
        for v in value.values():
            found=pools(v)
            if found is not None:return found
vc=next(p for p in pools(json.loads(block(out,c.POOLS))) if p.get('$key')==c.VC_POOL)
pairs={(e['$0x7ba4461c'],int(e['$0x98bab591']['$data'],16)) for e in vc['$0xee18971a']}
assert all((race,state) in pairs for race in c.VC_CONTENT for state in (c.FINISHED,c.FIRST,c.SECOND,c.THIRD))
try:c.apply(out,['races'])
except ValueError as e:assert 'already complete' in str(e)
else:raise AssertionError('Second completion changed an already complete save')
allowed={c.S._stats_block(before)[1][c.S._stats_block(before)[0]][0],c.POOLS,c.PERSISTENT}
new={r[0]:out[r[3]:r[3]+r[4]] for r in records(out)}
assert all(new[r[0]]==before[r[3]:r[3]+r[4]] for r in records(before) if r[0] not in allowed)
assert original==hashlib.sha256(fixture.read_bytes()).hexdigest()
print(json.dumps({'vcContentIds':10,'completedRaceRows':len(rows),'groupCountsVerified':True,'idempotent':True,'unrelatedBlocksUnchanged':True,'originalUnchanged':True,'rowsChanged':report['rowsChanged'],'rowsAdded':report['rowsAdded'],'serviceJobs':0}))
