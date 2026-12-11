import sys,json,zipfile,tempfile,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'app'))
import backend,levels,character_extras as ce
from save_blocks import block
fixture=sys.argv[1];member=sys.argv[2] if len(sys.argv)>2 else 'sdimg_SAVEDATASARC0006/SARC0006';root=Path(tempfile.mkdtemp(prefix='twist-player-slots-'))
digest=hashlib.sha256(Path(fixture).read_bytes()).hexdigest()
q=dict(input=fixture,member=member,acknowledged=True)
r=backend.main(dict(q,op='player_max',output=str(root/'max.zip')))
with zipfile.ZipFile(r['output']) as z:data=z.read(member)
for char in levels.read(data)['characters']:
 for a in char['levels'].values():assert a['level']==a['max'] and a['agree'],a
assert all(c['value']==12 for c in levels.read_shape(data)['characters'])
assert all(c['have']>=c['most'] for c in ce.read(data)['consumables'])
# Max all must not alter the permanent breaking-point field.
with zipfile.ZipFile(fixture) as z:before=z.read(member)
import re
assert re.findall(rb'"\$0x5a5b3473":([^,}]+)',data)==re.findall(rb'"\$0x5a5b3473":([^,}]+)',before)
r=backend.main(dict(q,op='delete_slot',output=str(root/'delete.zip')))
with zipfile.ZipFile(fixture) as z:old={n:z.read(n) for n in z.namelist()}
with zipfile.ZipFile(r['output']) as z:new={n:z.read(n) for n in z.namelist()}
assert new=={n:b for n,b in old.items() if not n.startswith(member.rsplit('/',1)[0]+'/')}
try:backend.main(dict(q,op='delete_slot',acknowledged=False,output=str(root/'refused.zip')));raise AssertionError('No acknowledgement accepted')
except ValueError:pass
assert not (root/'refused.zip').exists()
assert hashlib.sha256(Path(fixture).read_bytes()).hexdigest()==digest
print('Max all and slot deletion: values, pockets, permanent state preservation, exact remaining ZIP members, confirmation and original preservation passed')
