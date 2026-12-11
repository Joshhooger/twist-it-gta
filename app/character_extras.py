"""Character extras: bar lengths, carried consumables and gym memberships, written the way game saves hold them.

* Bar lengths (health, stamina, melee stamina, focus capacity) are kept four times: attribute slots
  0-3 and their mirror 30-33 in PlayerCharacter's attributeSet ($0x749dbb9e arrays in the block that
  holds $0xdad204f6), and stats points.<cap> / rank.<cap> for each character. 100 is the highest value
  the game writes; all four are raised to it together.
* Consumables a character carries are main-list rows at slotid_pocket under the character's own row
  (item 0x4f31c2d3 at slotid_character_0 for Lucia, _1 for Jason). The most the game writes on its own
  rows: Adrenaline 3, Zombix 5, Cigarettes 40, Macizo Cigar 3, Driip Vape 2, Joint 2,
  and each Manifestick 5; Coke Baggie 1. Joint 2 is witnessed in the locally tested save,
  not asserted as an absolute carry limit. A row is raised in place or added; higher counts stay.
* Gym memberships are rows document_membership_gym_<gym> at slotid_document under Lucia's sp_player
  row; gymmembershipowned counts them ('GYM MEMBERSHIPS PURCHASED x / 8'). All eight occur in saves.
Values are only raised; every other block is verified unchanged.
"""
import re, json, struct
import gta6_money as money
import weapons as w
import stats_named as S
import stats_rows as R
import car_care as cc
from clothing import _joaat as J, _walk
from save_blocks import block, records as block_records

CAPS = ('healthmax', 'staminamax', 'meleestaminamax', 'specialabilitymax')
CAP_LABELS = {'healthmax': 'Health', 'staminamax': 'Stamina', 'meleestaminamax': 'Melee stamina', 'specialabilitymax': 'Focus'}
BAR_MAX = 100
RE_ATTR = re.compile(rb'("\$0x749dbb9e":\{"\$content":"int_array","\$data":\[)([0-9,\-]*)(\])')
CONSUMABLES = {0x11b52f05: ('Adrenaline', 3), 0x2d06662e: ('Zombix', 5),
               J('consumable_pocket_cigarettes_001'): ('Cigarettes', 40), J('consumable_pocket_cigars_001'): ('Macizo Cigar', 3),
               J('consumable_pocket_vape_001'): ('Driip Vape', 2), J('consumable_pocket_weed_420'): ('Joint', 2),
               # Witnessed pocket row; game text confirms the label, internal token unknown.
               0x86c4f67d: ('Coke Baggie', 1),
               J('consumable_pocket_manifestick_001'): ('Manifestick', 5),
               J('consumable_pocket_manifestick_002'): ('Manifestick Pure', 5)}
CHARACTER_ROW, S_POCKET = 0x4f31c2d3, J('slotid_pocket')
GYMS = {'ajax': 'Ajax Gym', 'bayside': 'Bayside (Dynamix Fitness)', 'aichi': 'Aichi', 'majestic_hotel': 'Majestic Hotel',
        'ocean_beach': 'Ocean Beach', 'vice7': 'Vice 7', 'zenith': 'Zenith', 'zenith_y_hotel': 'Zenith (Y Hotel)'}
SP_PLAYER, S_DOCUMENT = J('sp_player'), J('slotid_document')
QTY, FLAG = '$0xe3fead7a', '$0x63b44f39'
WHO = {0: 'Lucia', 1: 'Jason'}


def _attr_block(data):
    for r in block_records(data):
        raw = data[r[3]:r[3] + r[4]]
        if b'"$0xdad204f6"' in raw and b'"$0x749dbb9e"' in raw: return r[0], raw
    raise ValueError('Character attributes not found in this save')


def _bars(data):
    code, raw = _attr_block(data)
    arrays = [[int(x) for x in m.group(2).split(b',')] for m in RE_ATTR.finditer(raw)]
    rows = S.read(data); stats = {}
    for r in rows:
        if r['stat'].lower() in ('points', 'rank') and r['item'].lower() in CAPS and r['scope'].lower() in ('charlucia', 'charjason'):
            stats[(r['stat'].lower(), r['item'].lower(), r['scope'].lower())] = r
    return code, raw, arrays, stats


def read(data):
    out = {'bars': [], 'consumables': [], 'gyms': [], 'events': missed_events(data)}
    try:
        _, _, arrays, stats = _bars(data)
        for i, cap in enumerate(CAPS):
            vals = [a[i] for a in arrays] + [a[i + 30] for a in arrays if len(a) > i + 30]
            vals += [r['value'] for k, r in stats.items() if k[1] == cap]
            out['bars'].append({'key': cap, 'label': CAP_LABELS[cap], 'lowest': min(vals) if vals else None, 'max': BAR_MAX})
    except ValueError as e:
        out['barsProblem'] = str(e)
    save = money.Save(data)
    for n, who in WHO.items():
        inv = save.inventories.get(n)
        if inv is None: continue
        rows = w.rows(inv.raw)
        have = {}
        for r in rows:
            it = r['data'][w.SPEC] & 0xffffffff
            if it in CONSUMABLES and r['data'][w.CAT] & 0xffffffff == S_POCKET: have[it] = r['data'][QTY]
        for it, (label, most) in CONSUMABLES.items():
            out['consumables'].append({'who': who, 'label': label, 'have': have.get(it, 0), 'most': most})
    inv = save.inventories.get(0)
    owned = {r['data'][w.SPEC] & 0xffffffff for r in w.rows(inv.raw)} if inv else set()
    for g, label in GYMS.items():
        out['gyms'].append({'key': g, 'label': label, 'owned': J('document_membership_gym_' + g) in owned})
    return out


def fill_bars(data):
    code, raw, arrays, stats = _bars(data)
    changed = 0
    def fix(m):
        nonlocal changed
        v = [int(x) for x in m.group(2).split(b',')]
        if len(v) < 34: raise ValueError('Attributes list is shorter than expected; nothing changed')
        for i in list(range(4)) + list(range(30, 34)):
            if v[i] < BAR_MAX: v[i] = BAR_MAX; changed += 1
        return m.group(1) + b','.join(str(x).encode() for x in v) + m.group(3)
    new = RE_ATTR.sub(fix, raw)
    out = data
    if new != raw:
        json.loads(new)
        from save_blocks import replace
        out = replace(data, {code: new})
    out, rep = R.upsert(out, [(r['table'], r['stat_hash'], r['item_hash'], r['scope_hash'], BAR_MAX) for r in stats.values()])
    if out == data: raise ValueError('Every bar is already full; nothing changed')
    allowed = {code, S._stats_block(data)[1][S._stats_block(data)[0]][0]}
    for r in block_records(data):
        if r[0] not in allowed and block(out, r[0]) != block(data, r[0]): raise ValueError('An unrelated block changed; nothing was saved')
    return out, {'attributeValuesRaised': changed, 'statsRaised': rep['set']}


def _ready(data):
    data, _ = cc.repair_order(data)
    save = money.Save(data); invs = save.block[money.K_ROOT][money.K_PARENT][money.K_INVENTORIES]
    return data, save, invs, w._all_ids(invs)


def fill_consumables(data):
    original = data
    data, save, invs, used = _ready(data); report = []
    for n, who in WHO.items():
        inv = save.inventories.get(n)
        if inv is None: continue
        raw = inv.raw; rows, _, reg = _walk(raw)
        parents = [r for r in rows if r['data'][w.SPEC] & 0xffffffff == CHARACTER_ROW]
        if len(parents) != 1: continue
        pid = parents[0]['data'][w.ID]
        for it, (label, most) in CONSUMABLES.items():
            mine = [r for r in rows if r['data'][w.SPEC] & 0xffffffff == it and r['data'][w.CAT] & 0xffffffff == S_POCKET]
            if len(mine) > 1: continue
            if mine:
                r = mine[0]
                if r['data'][QTY] < most:
                    w.arr(raw[w.TABLES[r['table'] - 1]][QTY])[r['position']] = most; report.append('%s %s %d -> %d' % (who, label, r['data'][QTY], most))
            else:
                cc._insert_child(raw, pid, cc.MAIN, {w.SPEC: it, w.CAT: S_POCKET, QTY: most, FLAG: False}, used)
                rows, _, reg = _walk(raw); report.append('%s %s added (%d)' % (who, label, most))
    if not report: raise ValueError('Every consumable is already at the most a character carries; nothing changed')
    out = save.to_bytes(); inv_code = save.records[save.block_no][0]
    for r in block_records(original):
        if r[0] != inv_code and block(out, r[0]) != block(original, r[0]): raise ValueError('An unrelated block changed; nothing was saved')
    return out, {'changes': report}


def add_gyms(data, gyms=None):
    gyms = list(gyms or GYMS)
    if not set(gyms) <= set(GYMS): raise ValueError('Unknown gym')
    original = data
    data, save, invs, used = _ready(data)
    raw = save.inventories[0].raw; rows, _, reg = _walk(raw)
    parents = [r for r in rows if r['data'][w.SPEC] & 0xffffffff == SP_PLAYER]
    if len(parents) != 1: raise ValueError("Lucia's player row was not found; nothing changed")
    owned = {r['data'][w.SPEC] & 0xffffffff for r in rows}; added = []
    for g in gyms:
        h = J('document_membership_gym_' + g)
        if h in owned: continue
        cc._insert_child(raw, parents[0]['data'][w.ID], cc.MAIN, {w.SPEC: h, w.CAT: S_DOCUMENT, QTY: 1, FLAG: False}, used)
        added.append(GYMS[g])
    if not added: raise ValueError('Those memberships are already owned; nothing changed')
    out = save.to_bytes()
    counter = [r for r in S.read(out) if r['stat_hash'] == J('gymmembershipowned') and r['scope'].lower() == 'story000']
    if counter:
        r = counter[0]; out, _ = R.upsert(out, [(r['table'], r['stat_hash'], r['item_hash'], r['scope_hash'], min(255, r['value'] + len(added)))])
    inv_code = save.records[save.block_no][0]; stats_code = S._stats_block(original)[1][S._stats_block(original)[0]][0]
    for r in block_records(original):
        if r[0] not in (inv_code, stats_code) and block(out, r[0]) != block(original, r[0]): raise ValueError('An unrelated block changed; nothing was saved')
    return out, {'added': added}


# Missed events: a time-limited side activity re-opens when its announcement post is marked read.
# ScriptSocialMedia 0x557e6aef holds a fixed table of posts {PostId $0x08a36043, PostStateFlags $0x56350faf};
# Lucia's "seen" bit is 1. The Chapter 3 "1010 x Grotti Collab" (post 0x5f5eeb7e, slot 89 in every save that
# has it) can then be started after Chapter 4 begins: five murals, code 1010, a '95 Grotti Cheetah and its garage.
SOCIAL = 0x557e6aef
EVENTS = {0x5f5eeb7e: "1010 x Grotti Collab ('95 Grotti Cheetah and garage)"}


def _posts(obj):
    return obj['$0x24d043f2']['$0x557e6aef']['$0x45a134ec']['$0x480afae2']


def missed_events(data):
    try: posts = _posts(json.loads(block(data, SOCIAL)))
    except (KeyError, ValueError): return []
    out = []
    for pid, label in EVENTS.items():
        hit = [p for p in posts if int(p['$0x08a36043']['$data'], 16) == pid]
        out.append({'id': '%08x' % pid, 'label': label, 'available': bool(hit), 'reopened': bool(hit) and bool(hit[0]['$0x56350faf'] & 1)})
    return out


def reopen_events(data):
    raw = block(data, SOCIAL); obj = json.loads(raw)
    if w.dumps(obj) != raw: raise ValueError('Social media block does not round-trip exactly')
    done = []
    for p in _posts(obj):
        pid = int(p['$0x08a36043']['$data'], 16)
        if pid in EVENTS and not p['$0x56350faf'] & 1:
            p['$0x56350faf'] |= 1; done.append(EVENTS[pid])
    if not done:
        if not any(e['available'] for e in missed_events(data)): raise ValueError('This save is from before the event was posted (Chapter 3); nothing changed')
        raise ValueError('The missed events are already re-opened; nothing changed')
    from save_blocks import replace
    return replace(data, {SOCIAL: w.dumps(obj)}), {'reopened': done}


def apply_all(data):
    """Apply the four available quick actions in memory; caller commits once or not at all."""
    state = read(data)
    bars = state.get('bars', [])
    operations = []
    skipped = []
    if state.get('barsProblem') or not bars or any(b['lowest'] is None for b in bars):
        skipped.append({'action': 'bars', 'reason': state.get('barsProblem') or 'Bar lengths unavailable'})
    elif any(b['lowest'] < b['max'] for b in bars):
        operations.append(('bars', fill_bars))
    if any(c['have'] < c['most'] for c in state['consumables']):
        operations.append(('consumables', fill_consumables))
    if any(not g['owned'] for g in state['gyms']):
        operations.append(('gyms', add_gyms))
    events = [e for e in state['events'] if e['available']]
    if any(not e['reopened'] for e in events):
        operations.append(('events', reopen_events))
    elif not events:
        skipped.append({'action': 'events', 'reason': 'No supported missed event is available in this slot'})
    if not operations:
        raise ValueError('Everything available is already filled or added; nothing changed')
    after = data
    details = {}
    for key, operation in operations:
        after, details[key] = operation(after)
    checked = read(after)
    done = {
        'bars': bool(checked['bars']) and all(b['lowest'] is not None and b['lowest'] >= b['max'] for b in checked['bars']),
        'consumables': all(c['have'] >= c['most'] for c in checked['consumables']),
        'gyms': all(g['owned'] for g in checked['gyms']),
        'events': all(e['reopened'] for e in checked['events'] if e['available']),
    }
    if not all(done[key] for key, _ in operations):
        raise ValueError('A quick action did not read back; nothing was saved')
    return after, {'applied': [key for key, _ in operations], 'details': details, 'skipped': skipped}
