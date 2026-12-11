"""Car care: make added cars behave like cars the game gave you, and fit performance upgrades.

What the game writes for a car it owns, and what Twist It's add-car did not:
  * Row order. The game keeps an inventory's Items index ($0xabb1e011) as a preorder walk of the
    record tree. Add-car appended rows at the end, so delivery from the phone failed for those cars.
    repair_order() re-lays every table in walk order (row contents and instance IDs unchanged).
  * Registration. An owned motorised road vehicle has a child row: item 0x1b0f3a0e at
    slotid_registration, quantity 1, equipped. Without it the game treats the car as stolen.
  * Upgrades. Turbo, transmission and nitrous are each two things: a word in the customisation
    record's hash table (tag 1) and a child row under the vehicle (item at
    slotid_vmod_<model>_base_<slot>, not equipped). Ids are the same for every model.
  * Serial. Inventory column $0x851442d9 is a per-vehicle instance id. With a preset value the game
    rebuilds the car stock and ignores added parts, so an upgrade gives the car a fresh one (and
    moves the current-vehicle reference in block 0x39f9d084 with it). Confirmed in game for nitrous.
  * Phone apps. Each phone's app bit field ($0x13964c2c in block 0x96f1a1c3); 8111 holds every bit
    seen in played saves and gave a Chapter 1 save the Scooter Bros app (confirmed in game).
Only the inventory block, the vehicle-record block, 0x39f9d084 and 0x96f1a1c3 can change; every
other block is verified byte-identical.
"""
import json, os, random, zlib, struct
import gta6_money as money
import weapons as w
import vehicle_extras as vx
from clothing import _walk, _joaat as J, _number
from provenance import allocate
from save_blocks import block, replace, records as block_records

VEH = '$0x6ebbccb1'
MAIN = '$0xfc8f2620'
QTY, FLAG = '$0xe3fead7a', '$0x63b44f39'
SERIAL, SAVEKEY = '$0x851442d9', '$0xd65b1f97'
REGISTRATION_ITEM = 0x1b0f3a0e
S_REGISTRATION = J('slotid_registration')
TRACKING = 0x39f9d084
PHONES = 0x96f1a1c3
PHONE_APPS = '$0x13964c2c'
JASON_PHONE, LUCIA_PHONE = 0x87435872, 0x1786051b
ALL_APPS = 8111
UPGRADES = {
    'turbo': {'label': 'Turbo', 'slot': 'induction', 'item': 0xd543d54b, 'word': 0x03b0dbd7},
    'transmission': {'label': 'Transmission', 'slot': 'transmission', 'item': 0xd82793df, 'word': 0x20d4dd0a},
    'nitrous': {'label': 'Nitrous', 'slot': 'boost', 'item': J('vehiclemod_nitrous_boost_basic'), 'word': J('nitrous_boost_basic')},
    # Engine level 4 as the mod shop wrote it on the tester Schutzen (Dec 3): row 0xe76c57be at slotid_vmod_<model>_base_engine;
    # record word 0x05f7b77f is common to all 28 records carrying that row and to no other engine.
    'engine': {'label': 'Engine level 4', 'slot': 'engine', 'item': 0xe76c57be, 'word': 0x05f7b77f, 'replace': True},
    # In-game-tested package: windows row plus all three protection record words.
    # Vehicle body armour was also confirmed in game by the tester.
    'bulletproof': {'label': 'Bulletproof package', 'slot': 'windows', 'item': 0x8e14f61f,
                    'word': 0xb8f23806, 'words': (0xb8f23806, 0x814a5969, 0x06f8b9a9)},
}
# Other engine rows and the one record word unique to each (same correlation over 102 saves); dropped when level 4 replaces them.
ENGINE_WORDS = {0x76796976: 0x2894c4fc, 0xb045325d: 0x77b196af, 0x50d68c1b: 0x21d5a89c, 0xb38a3a8f: 0x83fd8e1a, 0xf73945bd: 0xaf0083dc,
                0x7f1f68ac: 0xeab2ba57, 0x165d7228: 0xb46a82a2, 0x1a9c0577: 0x78871b1f, 0x9504945a: 0x390a5705, 0x4724ec6a: 0xee815092}
# Record words for the car's tracker. A stolen car carries the advanced one, and mod shops refuse it
# ("won't service stolen vehicles with advanced trackers"); cars you own carry the integrated one.
ADVANCED_TRACKER, INTEGRATED_TRACKER = J('advanced_tracker'), J('integrated_tracker')
TRACKER_ITEMS = {J('vehiclemod_advanced_tracker'), J('vehiclemod_integrated_tracker')}   # 0x2650b00f, 0x24532939
NOT_ROAD = {'PROG_VEHICLES_WATERCRAFT', 'PROG_VEHICLES_AIRCRAFT'}
BICYCLES = {'tribike', 'bmx', 'cruiser', 'scorcher'}
# Filed under service collections in the roster but not road vehicles.
NOT_ROAD_TOKENS = {'buzzard', 'cargobob', 'lazer', 'valkyrie', 'coastguard', 'seacab'}

_ROSTER = None
def roster():
    global _ROSTER
    if _ROSTER is None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars', 'game-vehicle-roster.json')
        with open(path, encoding='utf-8') as f: vs = json.load(f)['vehicles']
        _ROSTER = {'spec': {J(v['token'] + '_base_spec'): v for v in vs},
                   'item': {J('vehiclespec_%s_base_spec_item' % v['token']): v for v in vs}}
    return _ROSTER


def _store(col, value):
    """A 32-bit value in the representation the column already uses."""
    signed = any(isinstance(x, int) and not isinstance(x, bool) and x < 0 for x in col)
    return value - 2**32 if signed and value >= 2**31 else value


def _inv(save):
    inv = save.inventories.get(0)
    if inv is None or VEH not in inv.raw: raise ValueError('Vehicle inventory missing')
    return inv.raw


def _records_by_key(data):
    try: _, _, entries = vx._records(data)
    except (KeyError, ValueError): return {}
    out = {}
    for e in entries:
        out[e['$0x1b60404d'] & 0xffffffff] = e
    return out


def _model(item, rec):
    r = roster()
    if rec is not None:
        blob = bytes(x & 255 for x in w.arr(rec['$0x08ccb621']))
        if len(blob) >= 24:
            hit = r['spec'].get(struct.unpack_from('<I', blob, 16)[0])
            if hit: return hit
    return r['item'].get(item & 0xffffffff)


def _is_road(model):
    return (model is not None and model['collection'] not in NOT_ROAD
            and model['token'] not in BICYCLES and model['token'] not in NOT_ROAD_TOKENS)


def _children(rows, reg):
    kids = {}
    for r in rows:
        kids.setdefault(reg[r['data'][w.PARENT]], []).append(r)
    return kids


def _walk_ok(inv):
    try: _walk(inv); return True
    except ValueError: return False


def read(data):
    save = money.Save(data); inv = _inv(save)
    rows = w.check(inv); reg = w.arr(inv[w.REG]); kids = _children(rows, reg)
    recs = _records_by_key(data)
    cols = inv[VEH]; ids = w.arr(cols[w.ID]); items = w.arr(cols[w.SPEC]); keys = w.arr(cols[SAVEKEY])
    serials = [s & 0xffffffff for s in w.arr(cols[SERIAL])]
    out = []
    for row in range(len(ids)):
        rec = recs.get(keys[row] & 0xffffffff) if keys[row] else None
        model = _model(items[row], rec)
        children = kids.get(ids[row], [])
        slots = {c['data'][w.CAT] & 0xffffffff: c['data'][w.SPEC] & 0xffffffff for c in children}
        words = set()
        if rec is not None:
            try: _, _, hs = vx._entry(list(recs.values()), keys[row] & 0xffffffff); words = set(hs)
            except (ValueError, KeyError, TypeError): rec = None
        ups = {}
        for k, u in UPGRADES.items():
            fitted = all(h in words for h in u.get('words', (u['word'],)))
            if k == 'bulletproof':
                fitted = fitted and slots.get(J('slotid_vmod_%s_base_windows' % (model and model['token']))) == u['item']
            ups[k] = {'label': u['label'], 'installed': fitted, 'experimental': k == 'engine',
                      'canAdd': rec is not None and _is_road(model) and not fitted}
        out.append({'row': row, 'modelId': items[row] & 0xffffffff, 'token': model and model['token'],
                    'advancedTracker': ADVANCED_TRACKER in words or INTEGRATED_TRACKER in words or any(i in TRACKER_ITEMS for i in slots.values()),
                    'name': model and model['name'], 'road': _is_road(model), 'hasRecord': rec is not None,
                    'registered': S_REGISTRATION in slots, 'sharedSerial': serials.count(serials[row]) > 1,
                    'upgrades': ups})
    road = [v for v in out if v['road']]
    return {'trackers': sum(1 for v in out if v['advancedTracker']), 'vehicles': out, 'orderOk': all(_walk_ok(g.raw) for g in save.inventories.values()),
            'unregistered': sum(1 for v in road if not v['registered']), 'phoneApps': phone_apps(data)}


def _insert_child(inv, parent_id, table, values, used):
    """Append one row under parent_id at the end of its subtree, keeping the preorder walk."""
    rows, order, reg = _walk(inv)
    if parent_id not in reg: reg.append(parent_id)
    t = inv[table]; ti = w.TABLES.index(table) + 1
    full = dict(values); full[w.ID] = allocate(used); full[w.PARENT] = reg.index(parent_id)
    if set(full) != set(t): raise ValueError('Row columns do not match the table; nothing changed')
    position = len(w.arr(t[w.ID]))
    for k, v in full.items():
        col = w.arr(t[k]); col.append(_store(col, v) if k in (w.SPEC, w.CAT) else v)
    bytoken = {(r['position'] << 4) | r['table']: r for r in rows}
    parent_token = next(tok for tok, r in bytoken.items() if r['data'][w.ID] == parent_id)
    at = order.index(parent_token) + 1; inside = {parent_id}
    while at < len(order):
        r = bytoken[order[at]]
        if reg[r['data'][w.PARENT]] not in inside: break
        inside.add(r['data'][w.ID]); at += 1
    order.insert(at, (position << 4) | ti)
    _walk(inv)
    return full[w.ID]


def _verify_only(data, after, allowed):
    allowed = set(allowed)
    for r in block_records(data):
        if r[0] not in allowed and block(after, r[0]) != block(data, r[0]):
            raise ValueError('An unrelated block changed; nothing was saved')


def _inv_block(data):
    save = money.Save(data)
    return save.records[save.block_no][0]


def repair_order(data):
    save = money.Save(data); moved = 0
    for inv in save.inventories.values():
        try: _walk(inv.raw)
        except ValueError:
            _walk(inv.raw, repair=True); moved += 1
    if not moved: return data, 0
    after = save.to_bytes(); _verify_only(data, after, {_inv_block(data)})
    return after, moved


def swap_trackers(data):
    """Take the tracker part words out of every record. A stolen car carries advanced_tracker or the
    standard integrated_tracker; mod shops refuse both ("won't service stolen vehicles with ... trackers").
    Most cars the game parks for you carry neither."""
    try: raw, obj, entries = vx._records(data)
    except (KeyError, ValueError): return data, []
    save = money.Save(data); inv = _inv(save)
    keys = w.arr(inv[VEH][SAVEKEY]); changed = []
    for row, key in enumerate(keys):
        if not key: continue
        try: rec, blob, hashes = vx._entry(entries, key & 0xffffffff)
        except (ValueError, KeyError, TypeError): continue
        keep = [h for h in hashes if h not in (ADVANCED_TRACKER, INTEGRATED_TRACKER)]
        if len(keep) == len(hashes): continue
        new = bytearray(blob[:42] + struct.pack('<%dI' % len(keep), *keep) + blob[42 + 4 * len(hashes):])
        struct.pack_into('<Q', new, 0, len(new)); struct.pack_into('<I', new, 30, 4 + 4 * len(keep))
        struct.pack_into('<I', new, 38, len(keep)); vx.sections(bytes(new))
        w.arr(rec['$0x08ccb621'])[:] = list(new); rec['$0x5405a4f4'] = zlib.crc32(new) & 0xffffffff
        changed.append(row)
    out = replace(data, {vx.BLOCK: w.dumps(obj)}) if changed else data
    out, rows = remove_tracker_rows(out)
    return out, sorted(set(changed) | set(rows))


def remove_tracker_rows(data):
    """Delete tracker item rows (vehiclemod_advanced/integrated_tracker) under vehicles. Confirmed in game
    with the record word removal: the mod shop then accepted the car. Returns (bytes, vehicle rows)."""
    save = money.Save(data); inv = _inv(save)
    rows, order, reg = _walk(inv)
    vids = {v: i for i, v in enumerate(w.arr(inv[VEH][w.ID]))}
    doomed = [r for r in rows if r['data'][w.SPEC] & 0xffffffff in TRACKER_ITEMS and reg[r['data'][w.PARENT]] in vids
              and not any(reg[c['data'][w.PARENT]] == r['data'][w.ID] for c in rows)]
    if not doomed: return data, []
    hit = sorted({vids[reg[r['data'][w.PARENT]]] for r in doomed})
    for r in sorted(doomed, key=lambda r: (r['table'], r['position']), reverse=True):
        t = w.TABLES[r['table'] - 1]; pos = r['position']; ti = r['table']
        for col in inv[t].values(): w.arr(col).pop(pos)
        order.remove((pos << 4) | ti)
        for i, x in enumerate(order):
            if x & 15 == ti and (x >> 4) > pos: order[i] = ((x >> 4) - 1) << 4 | ti
    _walk(inv)
    return save.to_bytes(), hit


def register_cars(data):
    original = data
    # Order first: tracker-row removal and registration both need a valid preorder walk.
    data, repaired = repair_order(data)
    data, swapped = swap_trackers(data)
    save = money.Save(data); invs = save.block[money.K_ROOT][money.K_PARENT][money.K_INVENTORIES]
    inv = _inv(save); used = w._all_ids(invs); info = read(data)
    added = []
    for v in info['vehicles']:
        if not v['road'] or v['registered']: continue
        parent = w.arr(inv[VEH][w.ID])[v['row']]
        _insert_child(inv, parent, MAIN, {w.SPEC: REGISTRATION_ITEM, w.CAT: S_REGISTRATION, QTY: 1, FLAG: True}, used)
        added.append(v['name'] or 'Vehicle %d' % (v['row'] + 1))
    if not added and not repaired and not swapped: raise ValueError('Every road vehicle is already registered, in order and without an advanced tracker; nothing changed')
    after = save.to_bytes() if added else data
    _verify_only(original, after, {_inv_block(original), vx.BLOCK})
    check = read(after)
    if check['unregistered'] or not check['orderOk'] or check['trackers']: raise ValueError('Car fix failed read-back; nothing was saved')
    return after, {'registered': added, 'orderRepaired': bool(repaired), 'trackersRemoved': len(swapped)}


def _fresh_serial(used):
    while True:
        s = random.getrandbits(32)
        if s not in used and s not in (0, 0xffffffff): return s


def _move_tracking(data, old, new):
    """Point the current-vehicle entries ($0xfc9de891) that held the old serial at the new one.
    Text-level edit: this block holds floats that a JSON round-trip would rewrite."""
    import re
    raw = block(data, TRACKING); hits = []
    def sub(mo):
        v = int(mo.group(2))
        if v & 0xffffffff != old: return mo.group(0)
        hits.append(1)
        return mo.group(1) + str(new - 2**32 if v < 0 and new >= 2**31 else new).encode()
    out = re.sub(rb'("\$0xfc9de891"\s*:\s*)(-?\d+)(?![\d.eE])', sub, raw)
    if not hits: return data, 0
    json.loads(out)
    return replace(data, {TRACKING: out}), len(hits)


def apply_batch(data, actions):
    """Apply a reviewed selection atomically; follow vehicle IDs through row repairs."""
    if not isinstance(actions, list) or not 1 <= len(actions) <= 4096:
        raise ValueError('Select at least one vehicle change')
    initial = read(data)
    ids = w.arr(_inv(money.Save(data))[VEH][w.ID])
    plan, seen = [], set()
    for action in actions:
        if not isinstance(action, dict): raise ValueError('Invalid vehicle selection')
        kind = action.get('kind')
        if kind in ('register', 'apps'):
            key = (kind,)
            entry = (kind, None, None, None)
        elif kind == 'upgrade':
            row, upgrade = action.get('row'), action.get('upgrade')
            if type(row) is not int or not 0 <= row < len(ids) or upgrade not in UPGRADES:
                raise ValueError('Invalid vehicle upgrade selection')
            car = initial['vehicles'][row]
            if action.get('modelId') != car['modelId'] or not car['upgrades'][upgrade]['canAdd']:
                raise ValueError('Vehicle changed or upgrade unavailable; refresh the list')
            key = (kind, ids[row], upgrade)
            entry = (kind, ids[row], car['modelId'], upgrade)
        else: raise ValueError('Unknown vehicle change')
        if key in seen: raise ValueError('Duplicate vehicle change')
        seen.add(key); plan.append(entry)
    result, reports = data, []
    for kind, ident, model, upgrade in plan:
        if kind == 'register': result, report = register_cars(result)
        elif kind == 'apps': result, report = unlock_phone_apps(result)
        else:
            current_ids = w.arr(_inv(money.Save(result))[VEH][w.ID])
            if current_ids.count(ident) != 1: raise ValueError('Vehicle identity became ambiguous; nothing saved')
            result, report = add_upgrade(result, current_ids.index(ident), model, upgrade)
        reports.append(report)
    return result, {'changesApplied': len(reports), 'changes': reports}


def add_upgrade(data, row, model_id, kind):
    if kind not in UPGRADES: raise ValueError('Unknown upgrade')
    u = UPGRADES[kind]
    # Rows are numbered as read() showed them, before any order repair moves them: follow the car by its ID.
    ids0 = w.arr(_inv(money.Save(data))[VEH][w.ID])
    if not isinstance(row, int) or not 0 <= row < len(ids0): raise ValueError('Refresh the vehicle list')
    vid0 = ids0[row]
    data, repaired = repair_order(data)
    row = w.arr(_inv(money.Save(data))[VEH][w.ID]).index(vid0)
    info = read(data)
    car = info['vehicles'][row]
    if model_id is not None and car['modelId'] != int(model_id) & 0xffffffff: raise ValueError('Vehicle changed; refresh the list')
    if not car['hasRecord'] or not car['token']: raise ValueError('This vehicle has no customisation record to upgrade')
    if not car['road']: raise ValueError('Upgrades are for road vehicles only')
    if car['upgrades'][kind]['installed']: raise ValueError('%s is already fitted' % u['label'])
    # 1. record word
    save = money.Save(data); inv = _inv(save); key = w.arr(inv[VEH][SAVEKEY])[row] & 0xffffffff
    raw, obj, entries = vx._records(data); rec, blob, hashes = vx._entry(entries, key)
    drop = set()
    if u.get('replace'):
        rows0, _, reg0 = _walk(inv); vid0b = w.arr(inv[VEH][w.ID])[row]; slot0 = J('slotid_vmod_%s_base_%s' % (car['token'], u['slot']))
        engines = [r for r in rows0 if reg0[r['data'][w.PARENT]] == vid0b and r['data'][w.CAT] & 0xffffffff == slot0]
        if len(engines) > 1: raise ValueError('Multiple engine rows share this slot; cannot safely replace them')
        if any(r['data'][w.SPEC] & 0xffffffff not in ENGINE_WORDS and r['data'][w.SPEC] & 0xffffffff != u['item'] for r in engines):
            raise ValueError('Existing engine is not mapped; cannot safely replace its record word')
        drop = {ENGINE_WORDS[r['data'][w.SPEC] & 0xffffffff] for r in engines if r['data'][w.SPEC] & 0xffffffff in ENGINE_WORDS}
    keep = [h for h in hashes if h not in drop]
    keep += [h for h in u.get('words', (u['word'],)) if h not in keep]
    new = bytearray(blob[:42] + struct.pack('<%dI' % len(keep), *keep) + blob[42 + 4 * len(hashes):])
    struct.pack_into('<Q', new, 0, len(new)); struct.pack_into('<I', new, 30, 4 + 4 * len(keep))
    struct.pack_into('<I', new, 38, len(keep)); vx.sections(bytes(new))
    w.arr(rec['$0x08ccb621'])[:] = list(new); rec['$0x5405a4f4'] = zlib.crc32(new) & 0xffffffff
    data2 = replace(data, {vx.BLOCK: w.dumps(obj)})
    # 2. child row and fresh serial
    save = money.Save(data2); invs = save.block[money.K_ROOT][money.K_PARENT][money.K_INVENTORIES]; inv = _inv(save)
    used = w._all_ids(invs); vid = w.arr(inv[VEH][w.ID])[row]
    rows, _, reg = _walk(inv); slot = J('slotid_vmod_%s_base_%s' % (car['token'], u['slot']))
    existing = [r for r in rows if reg[r['data'][w.PARENT]] == vid and r['data'][w.CAT] & 0xffffffff == slot]
    if kind == 'bulletproof' and existing and (len(existing) != 1 or existing[0]['data'][w.SPEC] & 0xffffffff != u['item']):
        raise ValueError('This car has an unmapped windows part; nothing changed')
    if existing and u.get('replace'):
        r = existing[0]; colx = w.arr(inv[w.TABLES[r['table'] - 1]][w.SPEC]); colx[r['position']] = _store(colx, u['item'])
    elif not existing:
        _insert_child(inv, vid, MAIN, {w.SPEC: u['item'], w.CAT: slot, QTY: 1, FLAG: False}, used)
    col = w.arr(inv[VEH][SERIAL]); old = col[row] & 0xffffffff
    taken = {s & 0xffffffff for s in col}
    new_serial = _fresh_serial(taken); col[row] = _store(col, new_serial)
    data3 = save.to_bytes()
    data3, moved = _move_tracking(data3, old, new_serial)
    _verify_only(data, data3, {_inv_block(data), vx.BLOCK, TRACKING})
    check = read(data3)['vehicles'][row]
    if not check['upgrades'][kind]['installed']: raise ValueError('%s failed read-back; nothing was saved' % u['label'])
    return data3, {'row': row, 'rowMoved': bool(repaired), 'upgrade': u['label'], 'newSerial': '%08x' % new_serial, 'currentVehicleMoved': bool(moved),
                   'orderRepaired': bool(repaired), 'experimental': kind not in ('nitrous', 'turbo', 'transmission', 'bulletproof')}


def _phones(obj):
    try: return obj['$0x24d043f2']['$0x96f1a1c3']['$0x45a134ec']['$0x30aa3b16']
    except (KeyError, TypeError): return None


def phone_apps(data):
    try: phones = _phones(json.loads(block(data, PHONES)))
    except (KeyError, ValueError): return None
    if not phones: return None
    out = {}
    for p in phones:
        pid = _number(p.get('$0xdba48883', 0))
        if pid == JASON_PHONE: out['jason'] = p.get(PHONE_APPS)
        elif pid == LUCIA_PHONE: out['lucia'] = p.get(PHONE_APPS)
    out['complete'] = all(isinstance(v, int) and v | ALL_APPS == v for k, v in out.items() if k in ('jason', 'lucia') and v)
    return out


def unlock_phone_apps(data):
    raw = block(data, PHONES); obj = json.loads(raw)
    if w.dumps(obj) != raw: raise ValueError('Phone block does not round-trip exactly')
    phones = _phones(obj)
    if not phones: raise ValueError('Phone data not found in this save')
    changed = []
    for p in phones:
        pid = _number(p.get('$0xdba48883', 0)); v = p.get(PHONE_APPS)
        if not isinstance(v, int): continue
        # Jason always; Lucia only once her phone is in use (0 means she is not playable yet).
        if pid == JASON_PHONE or (pid == LUCIA_PHONE and v):
            if v | ALL_APPS != v: p[PHONE_APPS] = v | ALL_APPS; changed.append('Jason' if pid == JASON_PHONE else 'Lucia')
    if not changed: raise ValueError('The phone apps are already unlocked; nothing changed')
    after = replace(data, {PHONES: w.dumps(obj)})
    _verify_only(data, after, {PHONES})
    return after, {'phones': changed, 'value': ALL_APPS}
