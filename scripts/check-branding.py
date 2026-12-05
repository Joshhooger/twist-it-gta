from pathlib import Path
import struct,sys
APP=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'app'
checks={
 'weapons.py':['from provenance import allocate as allocate_twist_id','return allocate_twist_id(used)'],
 'provenance.py':["PREFIX='86000006669'",'def scan(data):'],
 'cars/gta6-cars.js':['let next = 8600000666900000000n','8600000666999999999n'],
 'cars/native/native-street.bundle.js':['let o=8600000666900000000n','o<=8600000666999999999n'],
 'backend.py':['normalize_ps5_allocation(files)','branded,icons=replace_icons(normalized'],
 'engine.cjs':["op:'prepare_encryption'","operation==='encrypt'",'this.preparing.delete(s.id)'],
}
for name,fragments in checks.items():
 text=(APP/name).read_text(encoding='utf-8')
 for fragment in fragments:assert fragment in text,f'Missing branding integration: {name}: {fragment}'
data=(APP/'assets/save-icon.png').read_bytes()
assert data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>IIBB',data[16:26])==(688,388,8,2)
print('PASS new-item marker and automatic save-icon integration:',APP)
