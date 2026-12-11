"""Check the protection write on a local decrypted fixture, without writing a save.
Usage: test-bulletproof.py package.zip [slot]
"""
import os, sys, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'app'))
import car_care as care, weapons as w, gta6_money as money, vehicle_extras as vx
from save_blocks import block

slot = int(sys.argv[2]) if len(sys.argv) > 2 else 6
with zipfile.ZipFile(sys.argv[1]) as z:
    data = z.read('sdimg_SAVEDATASARC%04d/SARC%04d' % (slot, slot))
before = care.read(data)
car = next(c for c in before['vehicles'] if c['upgrades']['bulletproof']['canAdd'])
after, report = care.add_upgrade(data, car['row'], car['modelId'], 'bulletproof')
check = care.read(after)
target = check['vehicles'][report['row']]
assert target['upgrades']['bulletproof']['installed']
assert not target['upgrades']['bulletproof']['canAdd']
assert not report['experimental']
assert check['orderOk']
assert [c['modelId'] for c in check['vehicles']] == [c['modelId'] for c in before['vehicles']]
assert not target['sharedSerial']
old = care._inv(money.Save(data)); new = care._inv(money.Save(after))
old_serial = w.arr(old[care.VEH][care.SERIAL])[car['row']]
assert w.arr(new[care.VEH][care.SERIAL])[report['row']] != old_serial
key = w.arr(new[care.VEH][care.SAVEKEY])[report['row']] & 0xffffffff
hashes = vx._entry(vx._records(after)[2], key)[2]
for word in care.UPGRADES['bulletproof']['words']:
    assert hashes.count(word) == 1
old_records = care._records_by_key(data); new_records = care._records_by_key(after)
for other_key in old_records:
    if other_key != key:
        assert old_records[other_key] == new_records[other_key]
try:
    care.add_upgrade(after, report['row'], car['modelId'], 'bulletproof')
    raise AssertionError('Repeat fitting was accepted')
except ValueError as e:
    assert 'already fitted' in str(e)
try:
    care.add_upgrade(data, car['row'], car['modelId'] ^ 1, 'bulletproof')
    raise AssertionError('Stale model was accepted')
except ValueError as e:
    assert 'Vehicle changed' in str(e)
print('bulletproof: words, windows row, fresh serial, other records, repeat and stale-model guards passed')
