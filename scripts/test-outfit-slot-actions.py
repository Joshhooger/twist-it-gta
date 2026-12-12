import sys,os,zipfile,copy,hashlib
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'..','app'))
import outfit_library as o,clothing as c
from save_blocks import block,records
p=sys.argv[1];digest=hashlib.sha256(open(p,'rb').read()).hexdigest()
with zipfile.ZipFile(p) as z:data=z.read('sdimg_SAVEDATASARC0006/SARC0006')
who='lucia';view=next(x for x in o.read(data)['characters'] if x['key']==who)
assert view['emptySlots']==0,'Use a full wardrobe fixture'
target=next(s for s in view['slots'] if s['writable'] and not s['empty']);entry=next(e for e in view['entries'] if e['canReplace'] and not e['alreadySaved'])
try:o.add(data,who,entry['id'],target['group']);raise AssertionError('Unconfirmed replacement accepted')
except ValueError as e:assert 'Confirm' in str(e)
after,r=o.add(data,who,entry['id'],target['group'],True);assert r['replaced'] and not r['filledSlotsPreserved']
A=o._state(data,who);B=o._state(after,who)
for old,new in zip(A[7],B[7]):
 if str(old['key'])!=target['group']:assert A[6][old['start']:old['end']]==B[6][new['start']:new['end']]
cleared,r=o.delete(data,who,target['group']);assert r['deleted'] and r['wardrobeItemsKept']
assert next(x for x in o.read(cleared)['characters'] if x['key']==who)['emptySlots']==1
for rec in records(data):
 if rec[0]!=c.APPEARANCE:assert block(data,rec[0])==block(cleared,rec[0])
refilled,r=o.add(cleared,who,entry['id']);assert r['filledSlotsPreserved']
raw=block(data,c.APPEARANCE);hidden=c._groups(raw,c.ACTORS[who])[c.HIDDEN_SLOT]['key'];worn=c.active_group(raw,c.ACTORS[who])
for group in (hidden,worn):
 if group is None:continue
 for action in (lambda:o.delete(data,who,group),lambda:o.add(data,who,entry['id'],group,True)):
  try:action();raise AssertionError('Protected slot accepted')
  except ValueError as e:assert 'not currently worn' in str(e)
assert hashlib.sha256(open(p,'rb').read()).hexdigest()==digest
print('Full wardrobe: explicit replacement, deletion, refill, other-slot/inventory preservation and hidden/worn refusals passed')
