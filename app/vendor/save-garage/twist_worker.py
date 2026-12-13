"""Isolated, local-only adapter. Only explicit bounded edits are exposed to Twist It."""

import sys,json,base64,hashlib

from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))

import garage,garagepolicekit as police,featurelib as fl,collectibles2,rangerewards,storyfixes,gungear,items,guns



def attempt(fn):

 try:return fn()

 except Exception as e:return {'problem':str(e),'detail':str(getattr(e,'detail',''))}

def garage_view(b,key=None):

 r=garage.read(b)

 fields=['key','guid','model','label','owner','where','modEdit','modWhy','paintFinish','sirenEdit','sirenWhy','siren','trunk','trunkGame','plate','plateEdit','plateWhy','mods']

 cars=[{k:c.get(k) for k in fields} for c in r['vehicles']]

 if key:

  matches=[c for c in cars if c['guid']==key]

  if len(matches)!=1:raise ValueError('This car changed. Choose it again.')

  c=matches[0];kit=police.MODELS.get(int(c['model'],16),{});c['policeOptions']={'liveries':[{'id':fl.hexid(w),'label':', '.join(police.DEPARTMENTS[k] for k in depts) or 'Police livery'} for w,depts in kit.get('liveries',())],'lights':[{'id':fl.hexid(x[0]),'label':x[1].replace('_',' / ')+' — '+(', '.join(police.DEPARTMENTS[k] for k in x[3]) or 'Police lights')} for x in kit.get('lights',())]};c['catalogue']=garage.mod_catalogue([c['model']]);return c

 for c in cars:c.pop('mods',None)

 return {'vehicles':cars,'problem':r.get('problem'),'paintFinishes':r['paintFinishes']['items'],'trunkCatalog':r['trunkCatalog']}

def read(b,area,key=None):

 if area=='cars':return garage_view(b,key)

 if area=='progress':

  col=attempt(lambda:collectibles2.read(b))

  return {'ranges':attempt(lambda:rangerewards.read(b)),'magazines':col.get('repairs',{}).get('magazineStyles',{}),'story':attempt(lambda:storyfixes.read(b))}

 if area=='weapons':

  return {'gear':gungear.read(b),'offers':guns.read(b).get('characters',{})}

 raise ValueError('Unknown editing area')

def apply(b,area,p):

 if area=='cars':

  c=garage_view(b,p['guid'])

  if c['model']!=p.get('model'):raise ValueError('The car changed. Choose it again.')

  req={'experimental':True};kind=p.get('kind');key=c['key']

  if kind=='mods':req['mods']=[{'key':key,'set':p['set']}]

  elif kind=='paint':req['finishes']=[{'key':key,'finish':p['item']}]

  elif kind=='police':req['sirens']=[dict(p['set'],key=key)]

  elif kind=='trunk':req['trunks']=[{'guid':c['guid'],'slots':p['slots']}]

  elif kind=='plate':req['plates']=[{'key':key,'from':c['plate'],'to':p['text']}]

  else:raise ValueError('Unknown car edit')

  return garage.apply(b,req)

 if area=='progress':

  kind=p.get('kind')

  if kind=='ranges':return rangerewards.apply(b,{'experimental':True,'give':'all'})

  if kind=='magazines':return collectibles2.apply(b,{'categories':[],'repair':['magazine_styles_unlock'],'experimental':['magstyleunlock']})

  if kind=='raul':return storyfixes.apply(b,{'raulCall':True})

  raise ValueError('Unknown progress repair')

 if area=='weapons':

  owner=p.get('owner');gun=p.get('gun');item=p.get('item')

  if owner not in ('lucia','jason'):raise ValueError('Choose a character')

  if p.get('kind')=='remove':return gungear.apply(b,{'remove':[{'owner':owner,'gun':gun,'item':item}]})

  if p.get('kind')=='variant':

   old=p.get('replace');out,log=(gungear.apply(b,{'remove':[{'owner':owner,'gun':gun,'item':old}]}) if old else (b,[]))

   out,added=items.apply(out,{'add':[{'owner':owner,'gun':gun.split('#')[0],'item':item}]})

   if not added or any(x.get('step')=='gun_full' or x.get('what')=='gun_full' for x in added):raise ValueError('No room for this variant. Choose a removable variant to replace.')

   return out,log+added

  raise ValueError('Unknown weapon edit')

 raise ValueError('Unknown editing area')

def main(q):

 b=base64.b64decode(q['data'],validate=True)

 if len(b)>32*1024*1024 or b[:4]!=b'JSAV':raise ValueError('Choose a supported decoded story save')

 if q.get('op')=='read':return read(b,q['area'],q.get('key'))

 if q.get('op')!='apply':raise ValueError('Unknown action')

 out,log=apply(b,q['area'],q.get('choice') or {})

 if out==b:raise ValueError('Already set, or this save has nothing eligible to change.')

 fl.Save(out)

 return {'data':base64.b64encode(out).decode(),'before':hashlib.sha256(b).hexdigest(),'report':log}

if __name__=='__main__':

 try:print(json.dumps({'ok':True,'data':main(json.load(sys.stdin))}))

 except Exception as e:print(json.dumps({'ok':False,'error':str(e)+(': '+str(e.detail) if getattr(e,'detail',None) else '')}));sys.exit(1)

