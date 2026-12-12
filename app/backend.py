"""Bounded local ZIP/JSAV operations. No extraction of archive paths, no network."""
import sys,json,struct,zipfile,hashlib,importlib.util,io,base64,re
from pathlib import Path,PurePosixPath
from datetime import datetime,timezone
from save_branding import replace_icons
from ps5_allocation import normalize as normalize_ps5_allocation
ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('money',ROOT/'gta6_money.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
MAX=512*1024*1024
CATALOG=json.loads((ROOT/'weapon-catalog.json').read_text(encoding='utf8'))
def _load(name):
 spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'));mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
PLAYER=_load('gta6_player');VITALS=_load('vitals');WEAPONS=_load('weapons');DIAG=_load('diagnose');STATSN=_load('stats_named');MODS=_load('vehicle_mods');WMODS=_load('weapon_mods');LEVELS=_load('levels');EXTRAS=_load('extras');PROGRESS=_load('progress');AMMO=_load('ammo');WREPAIR=_load('weapon_inventory_fixes')
WEAPON_LIBRARY=json.loads((ROOT/'weapons-library.json').read_text(encoding='utf8'))
CLOTH_CATALOG=_load('clothing_catalog');REMOVE_WEAPON=_load('weapon_removal');COMPARE=_load('save_compare');CLOTHING=_load('clothing');VEXTRA=_load('vehicle_extras');TOOLS=_load('tool_flags');CARCARE=_load('car_care');COMPLETE=_load('completion_lines');COMPENDIUM=_load('compendium');CHAREX=_load('character_extras');GUNFIN=_load('gun_finishes')
def sha(b):return hashlib.sha256(b).hexdigest()
def mission_header(data):
 # The original ASAV header survives decoding in the container's chives.dat.
 # SLAYER1 wrapper: count, name length, name, payload length, ASAV payload.
 at=0
 if data[:8]==b'SLAYER1\0':
  if len(data)<24:return None
  count,length=struct.unpack_from('<II',data,8)
  if count!=1 or not 1<=length<=128:return None
  at=24+length
 if len(data)<at+168 or data[at:at+4]!=b'ASAV':return None
 version=struct.unpack_from('<I',data,at+4)[0];header_length=struct.unpack_from('<I',data,at+16)[0]
 if version!=1 or not 168<=header_length<=len(data)-at:return None
 title=data[at+40:at+168].decode('utf-16le','strict').split('\0',1)[0].strip()
 if not title or len(title)>63 or any(ord(c)<32 for c in title):return None
 title=re.sub(r'^Autosave\s*[-–:]\s*','',title,flags=re.I)
 return title if title.lower()!='autosave' else None
def members(p):
 b=Path(p).read_bytes()
 if len(b)>MAX:raise ValueError('Save package exceeds 512 MB')
 if b[:2]!=b'PK':
  if b[:4]!=b'JSAV':raise ValueError('Choose a ZIP or a decoded JSAV save')
  return [(Path(p).name,b)]
 with zipfile.ZipFile(io.BytesIO(b)) as z:
  info=[i for i in z.infolist() if not i.is_dir()]
  if len(info)>2048 or sum(i.file_size for i in info)>MAX:raise ValueError('Archive exceeds safe limits')
  names=[i.filename.replace('\\','/') for i in info]
  if len({n.casefold() for n in names})!=len(names):raise ValueError('Duplicate archive paths')
  if any('..' in PurePosixPath(n).parts or n.startswith('/') or ':' in n or '\0' in n for n in names):raise ValueError('Unsafe archive path')
  return [(n,z.read(i)) for n,i in zip(names,info)]
def sfo(data):
 if len(data)<20 or data[:4]!=b'\0PSF':raise ValueError('Invalid save metadata')
 _,_,kt,dt,count=struct.unpack_from('<5I',data)
 if count>(len(data)-20)//16:raise ValueError('Truncated save metadata')
 result={};records={}
 for j in range(count):
  ko,fmt,size,capacity,off=struct.unpack_from('<HHIII',data,20+j*16);start=dt+off
  if kt+ko>=len(data) or start+size>len(data):raise ValueError('Invalid save metadata bounds')
  end=data.find(b'\0',kt+ko)
  if end<0:raise ValueError('Invalid save metadata key')
  k=data[kt+ko:end].decode('ascii');v=data[start:start+size];records[k]=(start,size,fmt)
  if k=='ACCOUNT_ID' and size==8:result['account_id']=f'{int.from_bytes(v,"little"):016x}'
  elif fmt==0x204:result[k]=v.rstrip(b'\0').decode('utf8','replace')
  elif k=='PARAMS' and size>=108:
   stamp=struct.unpack_from('<I',v,104)[0]
   if 1_500_000_000<stamp<2_500_000_000:result['saved_at']=datetime.fromtimestamp(stamp,timezone.utc).isoformat()
 return result,records
def inspect(p):
 files=members(p);metadata={};accounts=[];missions={}
 for n,b in files:
  if n.endswith('/sce_sys/param.sfo'):
   a,_=sfo(b);parent=n[:-len('/sce_sys/param.sfo')];metadata[parent]=a;accounts.append(a)
  elif n.endswith('/chives.dat'):
   try:missions[str(PurePosixPath(n).parent)]=mission_header(b)
   except (ValueError,UnicodeDecodeError,struct.error):pass
 encrypted_names=[PurePosixPath(n).name for n,b in files if PurePosixPath(n).name.startswith('sdimg_') and b[:4]==b'\x02\0\0\0']
 out={'mission_labels_version':1,'pocket_cash_version':1,'files':len(files),'encrypted_containers':len(encrypted_names),'encrypted_names':encrypted_names,'encrypted_sizes':{PurePosixPath(n).name:len(b) for n,b in files if PurePosixPath(n).name in encrypted_names},'saves':[],'accounts':accounts}
 for n,b in files:
  if b[:4]!=b'JSAV':continue
  meta=metadata.get(str(PurePosixPath(n).parent),{});base=PurePosixPath(n).name;match=re.fullmatch(r'SARC(\d{4})',base)
  mission=missions.get(str(PurePosixPath(n).parent)) or meta.get('SUB_TITLE') or None
  label=mission or ('Autosave' if base=='memory.dat' else 'Save '+str(int(match[1])) if match else base)
  row={'member':n,'label':label,'mission':mission,'mission_source':'ASAV header' if missions.get(str(PurePosixPath(n).parent)) else 'metadata' if mission else None,'slot':int(match[1]) if match else None,'saved_at':meta.get('saved_at'),'sha256':sha(b),'account_id':meta.get('account_id'),'title':meta.get('TITLE_ID')}
  try:
   m._check_header(b);save=m.Save(b);inv=save.inventories[0]
   info=m.limits(b)[0];row['money']={'bank':info['bank'],'cash':info['cash'],'cash_characters':m.pocket_cash(b),'max_bank':info['max_bank'],'max_cash':info['max_cash'],'supported':info['has_bank_stack_slot'],'withdrawable':info.get('withdrawable'),'reason':info.get('bank_unavailable_reason')}
   try:
    family=[i for i,x in enumerate(inv.id2) if x==2084597891 and inv._account_of(i)==1019291102]
    row['family_savings']=sum(inv.value[i] for i in family)
   except Exception:pass
   row['weapon_recipes']={};row['unknown_weapon_recipes']=[]
   for k in (0,1):
    if k not in save.inventories:continue
    t=save.inventories[k].raw.get('$0xc500ddf4',{});vals=m._arr(t.get('$0xbe8e255c')) or []
    row['weapon_recipes']['Lucia' if k==0 else 'Jason']=sorted({f'{x&0xffffffff:08x}' for x in vals})
    categories=m._arr(t.get('$0x12ae4287')) or []
    for spec_id,category in zip(vals,categories):
     recipe=f'{spec_id&0xffffffff:08x}'
     if category in CATALOG['categories'] and recipe not in CATALOG['recipes']:
      item={'recipe_id':recipe,'category_id':f'{category&0xffffffff:08x}','status':'unreviewed_weapon_candidate'}
      if item not in row['unknown_weapon_recipes']:row['unknown_weapon_recipes'].append(item)
  except Exception as e:row['error']=str(e)
  out['saves'].append(row)
 return out
def write_zip(dest,files):
 dest=Path(dest)
 if dest.exists():raise ValueError('Output already exists')
 with zipfile.ZipFile(dest,'x',zipfile.ZIP_DEFLATED) as z:
  for n,b in files:z.writestr(n,b)
 actual=members(dest)
 if dict(actual)!=dict(files):raise ValueError('ZIP verification failed')
 return {'output':str(dest),'sha256':sha(dest.read_bytes())}
def one(files,member):
 rows=[b for n,b in files if n==member]
 if len(rows)!=1 or rows[0][:4]!=b'JSAV':raise ValueError('Choose a supported decoded save slot')
 m._check_header(rows[0]);return rows[0]
def import_slot(q,files):
 donor=members(q['donor']);before=dict(files);source=one(donor,q['donor_member']);dparent=str(PurePosixPath(q['donor_member']).parent);slot=PurePosixPath(q['donor_member']).name
 if not re.fullmatch(r'SARC\d{4}',slot):raise ValueError('Only named manual save slots can be imported')
 source_files=[(n[len(dparent)+1:],b) for n,b in donor if n.startswith(dparent+'/')]
 smeta=dict(source_files).get('sce_sys/param.sfo')
 if not smeta or 'chives.dat' not in dict(source_files):raise ValueError('Donor needs its complete decrypted container, including metadata')
 dmeta,_=sfo(smeta)
 if dmeta.get('SAVEDATA_DIRECTORY')!='SAVEDATA'+slot:raise ValueError('Donor slot identity does not match its metadata')
 target=inspect(q['input']);accounts={a['account_id'] for a in target['accounts'] if a.get('account_id')};titles={a['TITLE_ID'] for a in target['accounts'] if a.get('TITLE_ID')}
 if len(accounts)!=1 or len(titles)!=1 or dmeta.get('TITLE_ID') not in titles:raise ValueError('Base and donor need one matching game title and an unambiguous base account')
 slots=[s for s in target['saves'] if s['slot'] is not None]
 if not slots:raise ValueError('Base needs a complete decoded manual save container')
 occupied=[s for s in slots if PurePosixPath(s['member']).name==slot]
 if occupied and not q.get('replace_confirmed'):raise ValueError('That slot is occupied. Review and confirm replacement first')
 if occupied:prefix=str(PurePosixPath(occupied[0]['member']).parent)
 else:
  example=PurePosixPath(slots[0]['member']).parent
  if not re.fullmatch(r'sdimg_SAVEDATASARC\d{4}',example.name):raise ValueError('Unsupported base container naming; refusing to invent slot metadata')
  prefix=str(example.parent/('sdimg_SAVEDATA'+slot))
 # Keep the donor's slot identity and packed companion. Rebind only SFO account.
 patched=bytearray(smeta);_,records=sfo(smeta);start,size,_=records.get('ACCOUNT_ID',(0,0,0))
 if size!=8:raise ValueError('Missing donor account metadata')
 patched[start:start+8]=int(next(iter(accounts)),16).to_bytes(8,'little')
 added=[(prefix+'/'+n,bytes(patched) if n=='sce_sys/param.sfo' else b) for n,b in source_files]
 keep=[(n,b) for n,b in files if not n.startswith(prefix+'/')]
 result=write_zip(q['output'],keep+added)
 after=dict(members(q['output']));assert all(after[n]==b for n,b in keep)
 assert after[prefix+'/'+slot]==source
 # All base companions outside the explicitly selected destination remain exact.
 assert all(n in after and after[n]==b for n,b in before.items() if not n.startswith(prefix+'/'))
 result.update({'slot':int(slot[4:]),'replaced':bool(occupied),'donor_gameplay_sha256':sha(source),'base_account':next(iter(accounts)),'needs_encryption':True,'other_slots_unchanged':True})
 return result
def main(q):
 if q['op']=='inspect':return inspect(q['input'])
 if q['op']=='zip_folder':
  src=Path(q['folder'])
  if not src.is_dir():raise ValueError('That is not a folder')
  files=[]
  for f in sorted(src.rglob('*')):
   if not f.is_file():continue
   rel=f.relative_to(src).as_posix()
   top=rel.split('/',1)[0]
   if not re.fullmatch(r'sdimg_[A-Za-z0-9_]{1,64}',top):raise ValueError('Not a save folder: '+rel)
   files.append((rel,f.read_bytes()))
  if not files:raise ValueError('That folder has no sdimg_ save containers in it')
  if sum(len(b) for _,b in files)>512*1024*1024:raise ValueError('That folder is over 512 MB')
  write_zip(Path(q['output']),files)
  return {'out':q['output'],'count':len(files)}
 files=members(q['input'])
 if q['op']=='prepare_encryption':
  normalized,allocation=normalize_ps5_allocation(files)
  branded,icons=replace_icons(normalized,(ROOT/'assets/save-icon.png').read_bytes())
  changed=allocation['changed'] or icons['changed']
  if not changed:return {'output':q['input'],'changed':False,'allocation':allocation,'icons':icons}
  return {**write_zip(q['output'],branded),'changed':True,'allocation':allocation,'icons':icons}
 if q['op']=='brand_icons':
  branded,report=replace_icons(files,(ROOT/'assets/save-icon.png').read_bytes())
  if not report['changed']:return {'output':q['input'],**report}
  return {**write_zip(q['output'],branded),**report}
 if q['op']=='import_slot':return import_slot(q,files)
 if q['op']=='delete_slot':
  if q.get('acknowledged') is not True:raise ValueError('Confirm the save slot deletion first')
  one(files,q['member'])
  name=PurePosixPath(q['member']).name
  if not re.fullmatch(r'SARC\d{4}',name):raise ValueError('Only manual save slots can be deleted')
  manual=[n for n,b in files if re.fullmatch(r'SARC\d{4}',PurePosixPath(n).name) and b[:4]==b'JSAV']
  if len(manual)<=1:raise ValueError('Keep at least one manual save slot in the package')
  parent=str(PurePosixPath(q['member']).parent)
  if not re.fullmatch(r'sdimg_SAVEDATASARC\d{4}',PurePosixPath(parent).name):raise ValueError('Unsupported save container layout')
  kept=[(n,b) for n,b in files if not n.startswith(parent+'/')]
  result=write_zip(q['output'],kept)
  return {**result,'deletedSlot':name,'removedFiles':len(files)-len(kept)}
 if q['op']=='split_encrypted':
  if not files:raise ValueError('No encrypted containers were found')
  for name,data in files:
   if not re.fullmatch(r'sdimg_[A-Za-z0-9_]{1,64}',name) or len(data)<0x1000 or data[:4]!=b'\x02\0\0\0':raise ValueError('Resign requires a complete encrypted PS5 container package')
  out=Path(q['outdir']);out.mkdir(parents=True,exist_ok=False);parts=[]
  for name,data in files:
   dest=out/name
   with dest.open('xb') as stream:stream.write(data)
   parts.append({'name':name,'path':str(dest)})
  return {'parts':parts}
 if q['op']=='split_containers':
  # one ZIP per save container (sdimg_*), so each can be encrypted on its own: GarlicSaves fails multi-container encrypts
  groups={}
  for n,b in files:
   top=n.split('/',1)[0]
   if not re.fullmatch(r'sdimg_[A-Za-z0-9_]{1,64}',top) or '/' not in n:raise ValueError('Unexpected file in the save package: '+n)
   groups.setdefault(top,[]).append((n,b))
  out=Path(q['outdir']);out.mkdir(parents=True,exist_ok=False);parts=[]
  for top in sorted(groups):
   dest=out/(top+'.zip');write_zip(dest,groups[top]);parts.append({'name':top,'path':str(dest)})
  return {'parts':parts}
 if q['op']=='merge_encrypted':
  merged=[];seen=set()
  for zp in q['inputs']:
   for n,b in members(zp):
    if '/' in n or b[:4]!=b'\x02\0\0\0':raise ValueError('A part did not come back as one encrypted container')
    if n.lower() in seen:raise ValueError('Two parts returned the same container: '+n)
    seen.add(n.lower());merged.append((n,b))
  return write_zip(q['output'],merged)
 if q['op']=='diagnose':
  r=DIAG.diagnose(q['input'],q.get('text',''));return {'text':r['text'],'topics':r['topics']}
 if q['op']=='name_single_container':
  # GarlicSaves can return one encrypted container under a made-up name (save_<uuid>).
  # Only when exactly one encrypted container comes back for exactly one sent: give it the expected name.
  name=str(q['name'])
  if not re.fullmatch(r'sdimg_[A-Za-z0-9_]{1,64}',name):raise ValueError('Unexpected container name')
  if len(files)!=1 or '/' in files[0][0] or files[0][1][:4]!=b'\x02\0\0\0' or len(files[0][1])<1024*1024:raise ValueError('Result is not a single encrypted container')
  r=write_zip(q['output'],[(name,files[0][1])]);r.update({'renamed_from':files[0][0],'renamed_to':name,'sha256':sha(files[0][1])});return r
 if q['op']=='replace_many':
  want={}
  for name,b64 in (q['data'] or {}).items():
   old=one(files,name);new=base64.b64decode(b64,validate=True)
   m._check_header(new);m.Save(new)
   if old[:16]!=new[:16]:raise ValueError('Edited save changed its format or block counts: '+name)
   want[name]=new
  if not want:raise ValueError('Nothing to write')
  r=write_zip(q['output'],[(n,want.get(n,b)) for n,b in files])
  r.update({'members':sorted(want),'other_files_unchanged':True,'report':q.get('report')})
  return r
 before=one(files,q['member'])
 if q['op']=='provenance':
  from provenance import scan
  return scan(before)
 if q['op']=='read':return {'data':base64.b64encode(before).decode(),'sha256':sha(before)}
 if q['op']=='clothing_catalog_read':return CLOTH_CATALOG.read(before,q['character'])
 if q['op']=='weapon_remove_read':return REMOVE_WEAPON.read(before)
 if q['op']=='compare_read':return COMPARE.entries(before,one(members(q['source_input']),q['source_member']))
 if q['op']=='weapon_mods':
  import named_weapon_mods
  return named_weapon_mods.loadouts(before)
 if q['op']=='levels_read':return LEVELS.read(before)
 if q['op']=='body_read':return LEVELS.read_shape(before)
 if q['op']=='clothing_read':return CLOTHING.read(before)
 if q['op']=='outfit_library_read':
  import outfit_library
  return outfit_library.read(before)
 if q['op']=='looks_read':
  import looks
  return looks.read(before)
 if q['op']=='vehicle_extra_read':return VEXTRA.read(before)
 if q['op']=='car_care_read':return CARCARE.read(before)
 if q['op']=='completion_read':return COMPLETE.read(before)
 if q['op']=='compendium_read':return COMPENDIUM.read(before)
 if q['op']=='charextras_read':return CHAREX.read(before)
 if q['op']=='gunfinishes_read':return GUNFIN.read(before)
 if q['op']=='inventory_tools_read':
  import inventory_tools
  return inventory_tools.read(before)
 if q['op']=='tool_read':return TOOLS.read(before)
 if q['op']=='extras_read':return EXTRAS.read(before)
 if q['op']=='progress_read':return PROGRESS.read(before)
 if q['op']=='ammo_read':return AMMO.read(before)
 if q['op']=='car_mods':return MODS.mods(before,int(q['row']),q.get('model_id'))
 if q['op']=='stats_list':
  rows=STATSN.read(before)
  term=str(q.get('query') or '').strip().lower()
  if term:rows=[r for r in rows if term in (r['label'] or '').lower() or term in (r['stat'] or '').lower() or term in (r['item'] or '').lower()]
  else:rows=[r for r in rows if r['on_screen']]
  rows.sort(key=lambda r:(not r['on_screen'],(r['label'] or '').lower(),(r['item'] or '').lower(),r['scope'] or 0))
  return {'total':len(rows),'stats':rows[:400]}
 extra=None
 if q['op'] in ('outfit_copy','clothing_add'):
  donor=one(members(q['donor']),q['donor_member'])
  if q.get('acknowledged') is not True:raise ValueError('Review the clothing change and acknowledge it first')
  if q['op']=='outfit_copy':after,extra=CLOTHING.copy_outfit(before,donor,q['character'],q['target_group'],q['donor_group'])
  else:after,extra=CLOTHING.add_clothing(before,donor,repair=q.get('repair') is True)
  m.Save(after)
 elif q['op']=='charextras_apply_all':
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge the quick actions first')
  after,extra=CHAREX.apply_all(before);m.Save(after)
 elif q['op'] in ('bars_fill','consumables_fill','gyms_add','clothing_add_all','events_reopen','gunfinishes_add'):
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge this edit first')
  if q['op']=='bars_fill':after,extra=CHAREX.fill_bars(before)
  elif q['op']=='consumables_fill':after,extra=CHAREX.fill_consumables(before)
  elif q['op']=='gyms_add':after,extra=CHAREX.add_gyms(before)
  elif q['op']=='events_reopen':after,extra=CHAREX.reopen_events(before)
  elif q['op']=='gunfinishes_add':after,extra=GUNFIN.apply(before,parts=q.get('parts') is True)
  else:
   if q.get('character') not in ('lucia','jason'):raise ValueError('Choose Lucia or Jason')
   after,extra=CLOTH_CATALOG.add_all(before,q['character'],repair=True)
  m.Save(after)
 elif q['op']=='compendium_apply':
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge this edit first')
  after,extra=COMPENDIUM.apply(before);m.Save(after)
 elif q['op']=='completion_apply':
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge this edit first')
  lines=q.get('lines')
  if not isinstance(lines,list) or not lines or not all(isinstance(x,str) for x in lines):raise ValueError('Choose at least one activity')
  after,extra=COMPLETE.apply(before,lines);m.Save(after)
 elif q['op'] in ('car_register','car_upgrade','car_batch','phone_apps','car_order'):
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge this edit first')
  if q['op']=='car_batch':after,extra=CARCARE.apply_batch(before,q.get('actions'))
  elif q['op']=='car_register':after,extra=CARCARE.register_cars(before)
  elif q['op']=='car_upgrade':after,extra=CARCARE.add_upgrade(before,int(q['row']),q.get('model_id'),str(q.get('upgrade')))
  elif q['op']=='car_order':
   after,n=CARCARE.repair_order(before)
   if not n:raise ValueError('Row order is already correct; nothing changed')
   extra={'orderRepaired':True}
  else:after,extra=CARCARE.unlock_phone_apps(before)
  m.Save(after)
 elif q['op']=='look_apply':
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge the look change first')
  import looks
  after,extra=looks.apply(before,q.get('lucia_look') or None,q.get('jason_look') or None);m.Save(after)
 elif q['op'] in ('outfit_library_add','outfit_library_delete'):
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge the outfit addition first')
  import outfit_library
  if q['op']=='outfit_library_delete':after,extra=outfit_library.delete(before,q.get('character'),q.get('target_group'))
  else:after,extra=outfit_library.add(before,q.get('character'),q.get('outfit_id'),q.get('target_group'),q.get('replace_confirmed') is True)
  m.Save(after)
 elif q['op']=='inventory_tools_give':
  if q.get('acknowledged') is not True:raise ValueError('Review and acknowledge the tool inventory edit first')
  import inventory_tools
  after,extra=inventory_tools.give(before,q.get('character'),q.get('tool_keys'));m.Save(after)
 elif q['op'] in ('nitrous_set','tracker_test','tool_grant'):
  if q.get('acknowledged') is not True:raise ValueError('Acknowledge the experimental edit first')
  if q['op']=='nitrous_set':after,extra=VEXTRA.add_nitrous(before,int(q['row']),q.get('model_id'))
  elif q['op']=='tracker_test':after,extra=VEXTRA.tracker_test(before,int(q['row']),q.get('model_id'))
  else:after,extra=TOOLS.grant(before)
  m.Save(after)
 elif q['op']=='progress_set':
  after,extra=PROGRESS.set_line(before,str(q['line']),q['value'])
  m.Save(after)
 elif q['op']=='ammo_set':
  if q.get('repair_variants'):
   after,extra=WREPAIR.repair_variants(before)
  elif q.get('add_missing'):
   after,added=WREPAIR.add_missing_ammo(before,q.get('characters',[0,1]));extra={'added':added}
  else:after,extra=(AMMO.fill(before) if q.get('fill') else AMMO.set_ammo(before,q['changes']))
  m.Save(after)
 elif q['op']=='weapon_mod_set':
  import named_weapon_mods
  after,extra=named_weapon_mods.fit(before,str(q['character']),int(q['row']),q['slot'],q['part'],q.get('index'))
  if not extra.get('changed'):raise ValueError('That part is already fitted; nothing was changed')
  m.Save(after)
 elif q['op']=='set_time':
  after,extra=EXTRAS.set_time(before,q['hour'],q['minute'],q.get('second',0))
  m.Save(after)
 elif q['op']=='set_meter':
  after,extra=EXTRAS.set_meter(before,q.get('who'))
  m.Save(after)
 elif q['op']=='levels_set':
  after,extra=LEVELS.set_levels(before,q['choice'])
  if not extra:raise ValueError('Those levels are already set; nothing was changed')
  m.Save(after)
 elif q['op']=='body_set':
  after,extra=LEVELS.set_shape(before,q['choice'])
  if not extra:raise ValueError('That body shape is already set; nothing was changed')
  m.Save(after)
 elif q['op']=='car_mod_set':
  after,extra=MODS.set_part(before,int(q['row']),int(q['index']),q['part'],q.get('model_id'))
  if not extra.get('changed'):raise ValueError('That part is already fitted; nothing was changed')
  m.Save(after)
 elif q['op']=='player_max':
  if q.get('acknowledged') is not True:raise ValueError('Review Max all first')
  after,health=VITALS.fill(before,skills=False)
  after,skills=LEVELS.set_levels(after,{who:dict(LEVELS.LEVEL_MAX) for who in ('lucia','jason')})
  shape_choice={c['key']:12 for c in LEVELS.read_shape(after)['characters'] if c['value']!=12}
  body=[]
  if shape_choice:after,body=LEVELS.set_shape(after,shape_choice)
  after,profile=PLAYER.fill(after,health=False,armour=False,skills=False,relationship=True,criminal=True,criminal_value=4)
  extras=CHAREX.read(after);bars=None;pockets=None
  if extras.get('barsProblem'):raise ValueError(extras['barsProblem'])
  if any(b['lowest'] is None for b in extras['bars']):raise ValueError('Bar lengths could not be read')
  if any(b['lowest']<b['max'] for b in extras['bars']):after,bars=CHAREX.fill_bars(after)
  if any(c['have']<c['most'] for c in extras['consumables']):after,pockets=CHAREX.fill_consumables(after)
  extra={'health':health,'skills':skills,'body':body,'profile':profile,'bars':bars,'pockets':pockets,'breakingPointUnchanged':True};m.Save(after)
 elif q['op']=='vitals':after,extra=VITALS.fill(before,skills=False);m.Save(after)  # skills edit not working reliably in game: left out
 elif q['op']=='stats_set':
  after=STATSN.set_value(before,str(q['table']),int(q['index']),q['value'],q.get('expected'))
  m.Save(after)
  extra={'stat':q.get('label') or '','value':q['value']}
 elif q['op']=='playerOption':
  kind=q.get('kind')
  if kind=='irredeemable':
   after,extra=PLAYER.set_irredeemable(before,q.get('character'),q.get('acknowledged',False))
  else:
   if kind not in ('relationship','criminal'):raise ValueError('Unknown player option')
   after,extra=PLAYER.fill(before,health=False,armour=False,skills=False,relationship=kind=='relationship',criminal=kind=='criminal',relationship_value=q.get('value',100) if kind=='relationship' else 100,criminal_value=q.get('value',4) if kind=='criminal' else 4)
   if kind=='relationship' and extra['relationship'] is None:raise ValueError('Relationship field not found; no changes made')
   if kind=='criminal' and len(extra['criminal'])!=2:raise ValueError('Expected criminal profile for both characters; no changes made')
  m.Save(after)
 elif q['op']=='guns':
  chapter=q.get('chapter1',False)
  if not isinstance(chapter,bool):raise ValueError('Invalid weapon mode')
  library=WEAPON_LIBRARY;allowed=None
  if chapter:
   excluded={0xf238661c,0xa0f6d6a7,0x362c337e,0xe685e32f,0x298d4e30}
   entries=WEAPON_LIBRARY['weapons'];kept={k:e for k,e in entries.items() if int(e['spec'],16) not in excluded}
   library={**WEAPON_LIBRARY,'weapons':kept}
   def specs(es):return {r['data'][WEAPONS.SPEC]&0xffffffff for e in es for r in e['rows']}
   allowed=specs(kept.values())-specs(e for e in entries.values() if int(e['spec'],16) in excluded)
  after,extra=WEAPONS.add_all(before,library);after,unl=WEAPONS.sync_unlocks(after,allowed);after,packed=WREPAIR.repair_variants(after);m.Save(after)
  if not any(c['added'] or c.get('variants') for c in extra) and not unl['unlocks_added'] and not any(unl['roster_added']) and not packed['variantsFixed']:
   why=[s for c in extra for s in c['skipped']]
   raise ValueError('No guns were added: '+('both characters already have every gun in the selected library.' if not why else '; '.join(why[:3])))
 elif q['op']=='money':
  if q.get('cash_character') is not None:
   after=m.edit_bytes(before,bank=q['bank']) if q.get('bank') is not None else before
   if q.get('cash') is not None:after=m.set_pocket_cash(after,q['cash_character'],q['cash'])
   elif q.get('bank') is None:raise ValueError('No money edit requested')
  else:after=m.edit_bytes(before,bank=q.get('bank'),cash=q.get('cash'))
 elif q['op']=='clothing_catalog_add':
  if q.get('accepted') is not True:raise ValueError('Acknowledge the experimental clothing addition first')
  after,extra=CLOTH_CATALOG.add(before,q['character'],q['items'],repair=q.get('repair') is True);m.Save(after)
 elif q['op']=='weapon_remove':
  if q.get('accepted') is not True:raise ValueError('Review and accept the weapon removal first')
  after,extra=REMOVE_WEAPON.remove(before,q['character'],q['spec'])
 elif q['op']=='compare_apply':
  if q.get('accepted') is not True:raise ValueError('Review and accept the comparison first')
  donor=one(members(q['source_input']),q['source_member'])
  base=base64.b64decode(q['base_data'],validate=True) if q.get('base_data') else before
  if base[:16]!=before[:16]:raise ValueError('Comparison changed the save format')
  m.Save(base)
  after,extra=COMPARE.apply(base,donor,q['items'])
 elif q['op']=='replace_bytes':
  after=base64.b64decode(q['data'],validate=True);m._check_header(after);m.Save(after)
  if before[:16]!=after[:16]:raise ValueError('Edited save changed its format or block counts')
 else:raise ValueError('Unknown save operation')
 r=write_zip(q['output'],[(n,after if n==q['member'] else b) for n,b in files]);r.update({'member':q['member'],'before_sha256':sha(before),'after_sha256':sha(after),'other_files_unchanged':True});r['report']=extra;return r
if __name__=='__main__':
 try:print(json.dumps({'ok':True,'data':main(json.load(sys.stdin))}))
 except Exception as e:print(json.dumps({'ok':False,'error':str(e)}));sys.exit(1)
