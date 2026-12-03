"""Compendium: mark every animal, vehicle and weapon as discovered.

Block 0xdbf71c51 holds one entry per discoverable type ($0x53786a88): parallel arrays of name hashes
($0x872289a1) and flags ($0x4b621302). 1 = animals, 3 = vehicles, 5 = weapons (0 people met and
6 equipment are left alone). Flag 1 = discovered (the game raises some to 3 when examined up close).
compendium-data.json lists every entry seen across 102 game and community saves, and the 'studied'
counters a 100% save holds (the checklist lines BASE MODEL VEHICLES, STANDARD ISSUE WEAPONS, ANIMALS
and the per-page vehicle counts). Missing entries are appended; counters are only raised.
"""
import json, os
import stats_rows as R
import completion_lines as C
import weapons as w
from save_blocks import block, replace, records as block_records

BLOCK = 0xdbf71c51
TYPES = {1: 'Animals', 3: 'Vehicles', 5: 'Weapons'}
_DATA = None


def data_file():
    global _DATA
    if _DATA is None:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'compendium-data.json'), encoding='utf-8') as f:
            _DATA = json.load(f)
    return _DATA


def _entries(obj):
    return obj['$0x7a47cb05']['$0xdbf71c51']['$0x1b02caf4']


def read(data):
    obj = json.loads(block(data, BLOCK)); ref = data_file()['types']; out = []
    for e in _entries(obj):
        t = e['$0x53786a88']
        if t not in TYPES: continue
        have = set(e['$0x872289a1'].get('$data', []))
        known = {h for h, _ in ref[str(t)]}
        out.append({'type': t, 'label': TYPES[t], 'discovered': len(have), 'known': len(known | have),
                    'missing': len(known - have)})
    return {'types': out}


def apply(data, types=None):
    types = set(types or TYPES)
    if not types <= set(TYPES): raise ValueError('Unknown compendium type')
    raw = block(data, BLOCK); obj = json.loads(raw)
    if w.dumps(obj) != raw: raise ValueError('Compendium block does not round-trip exactly')
    ref = data_file(); added = {}
    for e in _entries(obj):
        t = e['$0x53786a88']
        if t not in types: continue
        hs = e['$0x872289a1']; fs = e['$0x4b621302']
        if len(hs.get('$data', [])) != len(fs.get('$data', [])): raise ValueError('Compendium arrays differ in length')
        have = set(hs.get('$data', [])); n = 0
        for h, flag in ref['types'][str(t)]:
            if h in have: continue
            hs.setdefault('$data', []).append(h); fs.setdefault('$data', []).append(1); n += 1
        added[TYPES[t]] = n
    out = replace(data, {BLOCK: w.dumps(obj)}) if any(added.values()) else data
    # counters: the 100% save's studied values for the chosen types (vehicle pages go with vehicles)
    from clothing import _joaat as J
    studied = J('studied'); keep = []
    weapon = {J('weapons'), 0x8dc8c123, J('weaponsbaseonly')}
    for table, item, scope, value in ref['studied']:
        kind = 1 if item in (J('animals'), 0x4fa68fa3) else 5 if item in weapon else 3
        if kind in types: keep.append((table, studied, item, scope, value))
    out, rep = R.upsert(out, keep)
    out = C.refresh(out)
    if out == data: raise ValueError('The compendium is already complete for those types; nothing changed')
    from stats_named import _stats_block
    allowed = {BLOCK, _stats_block(data)[1][_stats_block(data)[0]][0]}
    for r in block_records(data):
        if r[0] not in allowed and block(out, r[0]) != block(data, r[0]): raise ValueError('An unrelated block changed; nothing was saved')
    return out, {'added': added, 'countersRaised': rep['set'] + rep['added']}
