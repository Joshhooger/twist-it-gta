"""Exercise pinned local writers in memory against an explicitly supplied fixture."""
import sys,json,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'app/vendor/save-garage'))
import twist_worker as w,garage,gungear,featurelib as fl
p=Path(sys.argv[1]);b=p.read_bytes();original=hashlib.sha256(b).hexdigest();r=w.garage_view(b)
results={}
def run(kind,choice,verify):
 out,log=w.apply(b,'cars',dict(choice,kind=kind));assert out!=b and log,kind
 fl.Save(out);verify(out);results[kind]=True;return out
for car in r['vehicles']:
 if not car['modEdit']:continue
 c=w.garage_view(b,car['guid']);cat=c['catalogue'];slots=cat['models'].get(c['model'],[])
 candidates=[(s,v) for s in slots for v in s['options'] if cat['names'].get(v) and not c['mods']['slots'].get(s['slot'],{}).get('locked') and v!=c['mods']['slots'].get(s['slot'],{}).get('part')]
 if not candidates:continue
 slot,value=next(((s,v) for s,v in candidates if s['slot']=='engine'),candidates[0])
 def check(out):
  d=w.garage_view(out,c['guid']);assert d['mods']['slots'][slot['slot']]['part']==value
  old=garage._records(fl.Save(b).text(garage.SEC_VEH)) if False else None
 run('mods',{'guid':c['guid'],'model':c['model'],'set':{slot['slot']:value}},check);break
for car in r['vehicles']:
 if car.get('paintFinish',{} ) and car['paintFinish'].get('edit'):
  finish=next(x for x in r['paintFinishes'] if x['name'] and x['item']!=car['paintFinish'].get('item'))
  run('paint',{'guid':car['guid'],'model':car['model'],'item':finish['item']},lambda o:None);break
for car in r['vehicles']:
 if car['sirenEdit']:
  c=w.garage_view(b,car['guid']);options=c['policeOptions']['lights'];v=next((x['id'] for x in options if x['id']!=c['siren']['lights']),None)
  if v:run('police',{'guid':c['guid'],'model':c['model'],'set':{'lights':v}},lambda o:None);break
car=next(c for c in r['vehicles'] if c['trunk'] and len(c['trunk']['slots'])<c['trunk']['size']);tr=car['trunk'];slots=[{'slotIndex':x['slotIndex'],'item':x['item'],'qty':x['qty'],'contents':[{'item':y['item'],'qty':y['qty']} for y in x['contents']]} for x in tr['slots']];idx=next(i for i in range(tr['size']) if not any(x['slotIndex']==i for x in slots));loot=r['trunkCatalog']['commodities'][0];slots.append({'slotIndex':idx,'item':loot['bag'],'qty':1,'contents':[{'item':loot['id'],'qty':1}]})
run('trunk',{'guid':car['guid'],'model':car['model'],'slots':slots},lambda o:None)
# Wrong-model guard and invalid option must fail before any result can commit.
for q in [dict(guid=car['guid'],model='00000000',kind='mods',set={'engine':'00000000'}),dict(guid=car['guid'],model=car['model'],kind='mods',set={'engine':'00000000'})]:
 try:w.apply(b,'cars',q);raise AssertionError('invalid edit accepted')
 except (ValueError,fl.FeatureError):pass
results['staleAndIncompatibleRefused']=True
out,log=w.apply(b,'progress',{'kind':'magazines'});assert out!=b and log;fl.Save(out);results['magazineStyles']=True
for kind in ['ranges','raul']:
 try:
  out,log=w.apply(b,'progress',{'kind':kind})
  assert out==b or log
 except fl.FeatureError:pass
results['ineligibleRepairsSafe']=True
# A full gun must refuse a new kit without replacement; with one removable kit it is one atomic edit.
wr=w.read(b,'weapons');person=next(x for x in wr['offers'] if any(v.get('full') and v.get('replace') and not v.get('edition') for v in x['variants']))
v=next(v for v in person['variants'] if v.get('full') and v.get('replace') and not v.get('edition'));q={'kind':'variant','owner':person['key'],'gun':v['gunKey'],'item':v['id']}
try:w.apply(b,'weapons',q);raise AssertionError('Full gun accepted kit')
except ValueError:pass
q['replace']=v['replace'][0]['id'];out,log=w.apply(b,'weapons',q);kits=gungear.read(out)[person['key']]['guns'][v['gunKey']]['kits'];assert any(x['item']==v['id'] for x in kits) and not any(x['item']==q['replace'] for x in kits);assert len(kits)<=v['kitMax'];results['atomicVariantReplacement']=True
assert p.read_bytes()==b and hashlib.sha256(b).hexdigest()==original
print(json.dumps(results))
