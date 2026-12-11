"""Check reference labels without changing compatibility or writing a save."""
import sys, os, re
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'..','app'))
import hash_names as h, vehicle_mods as v, weapon_mods as w, named_weapon_mods as n
lib=h.library()
for ident,names in lib['names'].items():
    value=int(ident);assert 0<=value<=0xffffffff
    for token in names:assert value in (h._joaat(token),h._joaat(token.lower()))
assert not h.token(2**32+1) and not h.token(True)
for ident,row in lib['collisions'].items():
    value=int(ident);assert not h.token(value)
    assert not h.token(value,'unrelated_namespace_')
    for token in row['names']:assert value in (h._joaat(token),h._joaat(token.lower()))
assert h.token(0xb8f23806)=='cmn_windows_statmod_bulletproof_01'
ids={int(k) for k in lib['names']};vehicles=(set(v.KIT_OF)&ids);weapons=set(w.PARTS)&ids
vehicle_new=weapon_new=0
for part in vehicles:
    if v.text_for(part):assert v.option_name(part)==v.text_for(part)
    elif h.label(part,'vehiclemod_'):
        assert v.option_name(part)==h.label(part,'vehiclemod_');vehicle_new+=1
for part in weapons:
    english=w.PARTS[part][1] or w._text(part)
    if english:assert w.part_name(part)==english and n.part_label(part)[0]==english
    elif h.label(part,'weaponmod_'):
        assert w.part_name(part)==h.label(part,'weaponmod_')==n.part_label(part)[0];weapon_new+=1
# Existing vehicle option IDs, order and exclusions stay exactly as the table specifies.
for part in list(vehicles)[:100]:
    expected=[p for p in v.KITS[v.KIT_OF[part]][1] if p!=part and p not in v.AMBIGUOUS]
    assert [x['part'] for x in v.options(part)]==expected
for container,parts in w.WEAPON_PARTS.items():
    for part in parts[:1]:
        if part not in w.PARTS:continue
        cat=w.PARTS[part][0];pool=[k for k,(c,_) in w.PARTS.items() if c==cat] if cat in w.GLOBAL else parts
        expected=[k for k in pool if k!=part and w.PARTS.get(k,(None,''))[0]==cat and w.PARTS.get(k,(None,''))[1]]
        assert [x['part'] for x in w.options(container,part)]==expected
print('Verified reference IDs:',len(lib['names']),'collision records:',len(lib['collisions']))
print('Improved compatible labels:',vehicle_new,'vehicle parts,',weapon_new,'weapon parts; option IDs/English labels preserved')
if len(sys.argv)>1:
    import zipfile, hashlib, clothing_catalog as c
    fixture=sys.argv[1];before=hashlib.sha256(open(fixture,'rb').read()).hexdigest()
    with zipfile.ZipFile(fixture) as z:data=z.read('sdimg_SAVEDATASARC0006/SARC0006')
    normal=c.read(data,'lucia');original_label=h.label
    try:
        h.label=lambda *args:''
        baseline=c.read(data,'lucia')
    finally:h.label=original_label
    for actual,old in zip(normal['entries'],baseline['entries']):
        assert {k:v for k,v in actual.items() if k!='name'}=={k:v for k,v in old.items() if k!='name'}
        if not old['name'].lower().startswith(('unnamed ','unknown ')):assert actual['name']==old['name']
    assert before==hashlib.sha256(open(fixture,'rb').read()).hexdigest()
    print('Clothing fallback: names only; supported/owned/recipes unchanged; source fixture unchanged')
