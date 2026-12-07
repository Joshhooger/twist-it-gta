"""Offline tests on a supplied decrypted JSAV; never overwrites it."""
import sys,json,copy
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'app'))
from gta6_player import set_irredeemable
from save_blocks import block,replace,records
original=Path(sys.argv[1]).read_bytes()
code=0x22a87829
before=json.loads(block(original,code));names={'lucia':'0x2fe5af54','jason':'0x257e5bac'}
for who,name in names.items():
 out,report=set_irredeemable(original,who,True)
 expected=copy.deepcopy(before)
 rows=expected['$0x7a47cb05']['$0x22a87829']['$0xdad204f6']
 selected=[r for r in rows if r['$0xacec22be']['$data']==name];assert len(selected)==1
 selected[0].update({'$0x177caa16':-100.0,'$0x5a5b3473':3})
 assert json.loads(block(out,code))==expected
 for rec in records(original):
  if rec[0]!=code:assert block(out,rec[0])==block(original,rec[0])
 again,_=set_irredeemable(out,who,True);assert again==out
 assert report['mayBePermanent'] and report['experimental']
for who,ack in [('lucia',False),('lucia','true'),('both',True)]:
 try:set_irredeemable(original,who,ack)
 except ValueError:pass
 else:raise AssertionError('Invalid request accepted')
malformed=copy.deepcopy(before);rows=malformed['$0x7a47cb05']['$0x22a87829']['$0xdad204f6'];target=next(r for r in rows if r['$0xacec22be']['$data']==names['lucia']);del target['$0x5a5b3473']
try:set_irredeemable(replace(original,{code:json.dumps(malformed,separators=(',',':')).encode()}),'lucia',True)
except ValueError:pass
else:raise AssertionError('Missing breaking-point field accepted')
print('Passed: both characters independently, only two selected fields changed, unrelated blocks unchanged, idempotence, acknowledgment/character/schema refusals. No originals written.')
