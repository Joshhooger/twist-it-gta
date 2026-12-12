"""Regression: captured hair overrides, wardrobe preservation and stable reapplication."""
import sys,os,zipfile,hashlib
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'..','app'))
import looks,clothing as c,clothing_catalog as cc,weapons as w
from save_blocks import block,records

path,member=sys.argv[1:3]
digest=hashlib.sha256(open(path,'rb').read()).hexdigest()
with zipfile.ZipFile(path) as z:data=z.read(member)
after,report=looks.apply(data,lucia='vicki')
raw=block(data,c.APPEARANCE);new=block(after,c.APPEARANCE)
for who in c.ACTORS:
    oldgroups=c._groups(raw,c.ACTORS[who]);newgroups=c._groups(new,c.ACTORS[who])
    for i in c.OUTFIT_SLOTS:
        assert raw[oldgroups[i]['start']:oldgroups[i]['end']]==new[newgroups[i]['start']:newgroups[i]['end']]
assert raw[slice(*looks._actor_span(raw,c.ACTORS['jason']))]==new[slice(*looks._actor_span(new,c.ACTORS['jason']))]
slots={0x68146fbf,0xc428c925}
def hair(value):
    children=cc.inventory(value,'lucia')[-1]
    return [{k:v for k,v in r['data'].items() if k not in (w.ID,w.PARENT)} for r in children if r['data'][w.CAT]&0xffffffff in slots]
entry=next(e for e in looks._library()['looks'] if e['id']=='vicki')
if 'barberHair' in entry:
    recipe=entry['barberHair'];assert hair(after)==recipe
else:
    expected={(slot,int(entry['barber'][name],16)) for slot,name in looks.BARBER.items() if slot in slots and entry['barber'].get(name) is not None}
    assert {(r[w.CAT]&0xffffffff,r[w.SPEC]&0xffffffff) for r in hair(after)}==expected
    recipe=hair(after)
assert not any(r[w.CAT]&0xffffffff==0x68146fbf for r in hair(after))
for rec in records(data):
    if rec[0] not in (c.APPEARANCE,0xd3f59a5e):assert block(data,rec[0])==block(after,rec[0])
again,_=looks.apply(after,lucia='vicki');assert hair(again)==recipe
assert max(looks.barber_rows(after)['lucia'].values())<=1
assert hashlib.sha256(open(path,'rb').read()).hexdigest()==digest
print('PASS: donor hair settings, no stale hairstyle override, saved outfits and unchosen character preserved; original unchanged')
