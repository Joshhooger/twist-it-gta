"""Read the modification parts fitted to a stored vehicle.

Model (confirmed against the tester slot 4, 2026-11-26): a vehicle lives in the vehicle table
($0x6ebbccb1) of inventory 0. Its parts are ordinary main-table records whose container
column points at the vehicle's uid through the parent register. A part belongs to a "kit":
the list of parts the game will accept in that position. Parts outside any kit (restoration
items, the trunk, structural records) are not reported.

Mapping of the kits to English mod types comes from iforgottosave's vehicle_parts_data,
used with his permission. Read-only: nothing here writes to a save.
"""
import importlib.util, os

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


money = _load('gta6_money')
_parts = _load('vehicle_parts_data')
_names = _load('stat_names_data')

MOD_TYPES, KITS, AMBIGUOUS = _parts.MOD_TYPES, _parts.KITS, _parts.AMBIGUOUS
KIT_OF = {p: k for k, (_, ps) in enumerate(KITS) for p in ps if p not in AMBIGUOUS}

VEHICLE_TABLE = '$0x6ebbccb1'
MAIN_TABLE = '$0xfc8f2620'
REGISTER = '$0xd558e4da'
F_UID, F_CONTAINER, F_ITEM, F_SLOT = '$0xb4bfeab1', '$0xc5730137', '$0xbe8e255c', '$0x12ae4287'


def _u32(x):
    return x & 0xffffffff if isinstance(x, int) else None


def _col(raw, table, field):
    t = raw.get(table)
    if not isinstance(t, dict):
        return []
    return money._arr(t.get(field)) or []


def text_for(part):
    """The game's own English name for a part, where it has one ('Black')."""
    return _names.TEXT.get(_names.NAMES.get(_u32(part)), '')


def option_name(part):
    """'Black' where the game names it, else 'Respray 204 of 250' — its place in the kit."""
    part = _u32(part)
    named = text_for(part)
    if named:
        return named
    k = KIT_OF.get(part)
    if k is None:
        return 'Part %08X' % part
    from hash_names import label as reference_label
    reference = reference_label(part, 'vehiclemod_')
    if reference:
        return reference
    label, ps = KITS[k]
    return '%s %d of %d' % (MOD_TYPES[label], ps.index(part) + 1, len(ps))


def options(part):
    """[{'part','name'}] that could sit in this position instead, in the game's own order."""
    k = KIT_OF.get(_u32(part))
    if k is None:
        return []
    return [{'part': p, 'name': option_name(p)}
            for p in KITS[k][1] if p != _u32(part) and p not in AMBIGUOUS]


def mods(data, row, model_id=None):
    """Parts fitted to vehicle `row` of the vehicle table: [{type,name,part,slot,options,note}].

    `model_id` guards against a stale list: pass describeRow()'s modelId (the vehicle table's own
    item column, NOT its .model, which comes from the block-16 entry) and a mismatch raises rather
    than reporting someone else's car.
    """
    save = money.Save(data)
    inv = save.inventories.get(0)
    if inv is None:
        raise ValueError('This save has no inventory to read vehicles from')
    raw = inv.raw
    uids = _col(raw, VEHICLE_TABLE, F_UID)
    if not 0 <= row < len(uids):
        raise ValueError('That vehicle is not in this save; refresh the car list')
    models = _col(raw, VEHICLE_TABLE, F_ITEM)   # the vehicle table's item column is its model
    here = _u32(models[row]) if row < len(models) else None
    if model_id is not None and here is not None and _u32(int(model_id)) != here:
        raise ValueError('The car list is out of date; reopen the Cars tab')
    register = money._arr(raw.get(REGISTER)) or []
    want = _u32(uids[row])
    mine = {i for i, u in enumerate(register) if _u32(u) == want}
    if not mine:
        return {'model': here, 'parts': [], 'children': 0}
    containers = _col(raw, MAIN_TABLE, F_CONTAINER)
    items = _col(raw, MAIN_TABLE, F_ITEM)
    slots = _col(raw, MAIN_TABLE, F_SLOT)
    kids = [i for i, c in enumerate(containers) if c in mine]
    shared = {}
    for i in kids:
        s = _u32(slots[i]) if i < len(slots) else None
        shared[s] = shared.get(s, 0) + 1
    out = []
    for i in kids:
        part = _u32(items[i]) if i < len(items) else None
        k = KIT_OF.get(part)
        if k is None:
            continue
        slot = _u32(slots[i]) if i < len(slots) else None
        twin = shared.get(slot, 0) > 1
        out.append({
            'type': MOD_TYPES[KITS[k][0]],
            'name': option_name(part),
            'part': part,
            'slot': slot,
            'index': i,
            'note': 'Two parts share this position' if twin else '',
            'options': [] if twin else options(part),
        })
    out.sort(key=lambda x: (x['type'], x['name']))
    return {'model': here, 'parts': out, 'children': len(kids)}


def set_part(data, row, index, part, model_id=None):
    """Replace the part in main-table record `index` on vehicle `row` with `part`.

    EXPERIMENTAL. Writes into the vehicle's part records in the inventory block. The block is
    rebuilt through Save.to_bytes(), which only accepts a block that round-trips byte-exact,
    so the file stays structurally valid; whether the game accepts the swapped part is what
    the testing is for. Refuses anything it cannot check: a part from another kit, a position
    shared by two records, a part the vehicle already carries, or a record that does not
    belong to this vehicle.
    """
    part = _u32(int(part))
    save = money.Save(data)
    inv = save.inventories.get(0)
    if inv is None:
        raise ValueError('This save has no inventory to edit')
    raw = inv.raw
    uids = _col(raw, VEHICLE_TABLE, F_UID)
    if not 0 <= row < len(uids):
        raise ValueError('That vehicle is not in this save; reopen the Cars tab')
    models = _col(raw, VEHICLE_TABLE, F_ITEM)
    here = _u32(models[row]) if row < len(models) else None
    if model_id is not None and here is not None and _u32(int(model_id)) != here:
        raise ValueError('The car list is out of date; reopen the Cars tab')
    register = money._arr(raw.get(REGISTER)) or []
    mine = {i for i, u in enumerate(register) if _u32(u) == _u32(uids[row])}
    if not mine:
        raise ValueError('This vehicle has no part records')
    containers = _col(raw, MAIN_TABLE, F_CONTAINER)
    items = _col(raw, MAIN_TABLE, F_ITEM)
    slots = _col(raw, MAIN_TABLE, F_SLOT)
    if not 0 <= index < len(items):
        raise ValueError('That part is no longer in this save; reopen the Cars tab')
    if containers[index] not in mine:
        raise ValueError('That part does not belong to this vehicle; reopen the Cars tab')
    current = _u32(items[index])
    if current == part:
        return data, {'changed': False}
    if current not in KIT_OF:
        raise ValueError('The fitted part is not in a parts list we can read; left unchanged')
    if part not in {o['part'] for o in options(current)}:
        raise ValueError('That option is not in the same parts list as the fitted part')
    slot = _u32(slots[index]) if index < len(slots) else None
    kids = [i for i, c in enumerate(containers) if c in mine]
    if sum(1 for i in kids if (_u32(slots[i]) if i < len(slots) else None) == slot) > 1:
        raise ValueError('Two parts share this position; it is left unchanged')
    if any(_u32(items[i]) == part for i in kids if i != index):
        raise ValueError('This vehicle already has that part fitted')
    was = items[index]
    items[index] = part - 2 ** 32 if (isinstance(was, int) and was < 0 and part >= 2 ** 31) else part
    out = save.to_bytes()
    check = mods(out, row)
    if not any(p['index'] == index and p['part'] == part for p in check['parts']):
        raise ValueError('The edit did not read back correctly; nothing was written')
    return out, {'changed': True, 'from': option_name(current), 'to': option_name(part),
                 'type': MOD_TYPES[KITS[KIT_OF[part]][0]] if part in KIT_OF else ''}
