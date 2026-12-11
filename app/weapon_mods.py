"""Read the attachments fitted to the weapons in a save.

Chain (iforgottosave's weapons.py model, confirmed against the tester slot 4, 2026-11-26):
a weapon record in the weapon table ($0xc500ddf4) has a child in the main table whose item is
an "attachment container" the weapon definition names; that container's own children are the
fitted attachments, one per position, each item a part id from the game's weapon metadata.
Both links go through the parent register, same as the vehicle parts.

Part categories, names and per-weapon compatibility come from iforgottosave's
weapon_parts_data, used with his permission. Attachment changes are experimental and validated before writing.
"""
import importlib.util, os

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


money = _load('gta6_money')
_wp = _load('weapon_parts_data')
_names = _load('stat_names_data')

CATEGORIES, GLOBAL, PARTS, WEAPON_PARTS = _wp.CATEGORIES, _wp.GLOBAL, _wp.PARTS, _wp.WEAPON_PARTS

WEAPON_TABLE = '$0xc500ddf4'
MAIN_TABLE = '$0xfc8f2620'
REGISTER = '$0xd558e4da'
F_UID, F_CONTAINER, F_ITEM, F_SLOT = '$0xb4bfeab1', '$0xc5730137', '$0xbe8e255c', '$0x12ae4287'
CHARACTERS = {0: 'Lucia', 1: 'Jason'}
_INV = {v: k for k, v in CHARACTERS.items()}


def _u32(x):
    return x & 0xffffffff if isinstance(x, int) else None


def _col(raw, table, field):
    t = raw.get(table)
    return (money._arr(t.get(field)) or []) if isinstance(t, dict) else []


def _text(item):
    return _names.TEXT.get(_names.NAMES.get(_u32(item)), '')


def part_name(item):
    """'Swamp Camo' where the game names the part, else its category and id."""
    item = _u32(item)
    named = PARTS.get(item, (None, ''))[1] or _text(item)
    if named:
        return named
    from hash_names import label as reference_label
    reference = reference_label(item, 'weaponmod_')
    if reference:
        return reference
    cat = PARTS.get(item, (None,))[0]
    return '%s %08X' % (CATEGORIES.get(cat, 'Part'), item)


def options(container, part):
    """[{'part','name'}] that could sit in this position instead, named ones only."""
    container, part = _u32(container), _u32(part)
    if container not in WEAPON_PARTS or part not in PARTS:
        return []
    cat = PARTS[part][0]
    pool = [k for k, (c, _) in PARTS.items() if c == cat] if cat in GLOBAL else WEAPON_PARTS[container]
    return [{'part': k, 'name': PARTS[k][1]} for k in pool
            if k != part and PARTS.get(k, (None, ''))[0] == cat and PARTS.get(k, (None, ''))[1]]


def loadouts(data):
    """Weapons carrying attachments: [{character,weapon,weapon_name,parts:[...]}], read-only."""
    save = money.Save(data)
    out = []
    for group, inv in sorted(save.inventories.items()):
        raw = inv.raw
        register = money._arr(raw.get(REGISTER)) or []
        if not register:
            continue
        # register index -> the uid it points at
        points_at = {i: _u32(u) for i, u in enumerate(register)}
        containers = _col(raw, MAIN_TABLE, F_CONTAINER)
        items = _col(raw, MAIN_TABLE, F_ITEM)
        slots = _col(raw, MAIN_TABLE, F_SLOT)
        uids = _col(raw, MAIN_TABLE, F_UID)
        kids = {}
        for i, c in enumerate(containers):
            parent = points_at.get(c)
            if parent is not None:
                kids.setdefault(parent, []).append(i)
        who = CHARACTERS.get(group, 'inventory %s' % group)
        wuids = _col(raw, WEAPON_TABLE, F_UID)
        witems = _col(raw, WEAPON_TABLE, F_ITEM)
        for row, wuid in enumerate(wuids):
            witem = _u32(witems[row]) if row < len(witems) else None
            for ci in kids.get(_u32(wuid), []):
                box = _u32(items[ci]) if ci < len(items) else None
                if box not in WEAPON_PARTS:
                    continue
                inside = kids.get(_u32(uids[ci]), []) if ci < len(uids) else []
                fitted = {_u32(items[p]) for p in inside if p < len(items)}
                shared = {}
                for p in inside:
                    s = _u32(slots[p]) if p < len(slots) else None
                    shared[s] = shared.get(s, 0) + 1
                parts = []
                for p in inside:
                    item = _u32(items[p]) if p < len(items) else None
                    cat = PARTS.get(item, (None,))[0]
                    if cat is None:
                        continue
                    slot = _u32(slots[p]) if p < len(slots) else None
                    twin = shared.get(slot, 0) > 1
                    parts.append({
                        'label': CATEGORIES.get(cat, 'Part'),
                        'name': part_name(item),
                        'part': item,
                        'slot': slot,
                        'index': p,
                        'note': 'Two parts share this position' if twin else '',
                        'options': [] if twin else [o for o in options(box, item) if o['part'] not in fitted],
                    })
                if not parts:
                    continue
                parts.sort(key=lambda x: (x['label'], x['name']))
                out.append({'character': who, 'row': row, 'weapon': witem,
                            'weapon_name': _text(witem) or ('Weapon %08X' % (witem or 0)),
                            'container': box, 'parts': parts})
    out.sort(key=lambda x: (x['character'], x['weapon_name'], x['row']))
    return {'loadouts': out}


def set_part(data, character, row, index, part):
    """Replace the attachment in main-table record `index` with `part`. EXPERIMENTAL.

    Refuses anything it cannot check: a part from another category, one the weapon's own list does
    not accept, a position shared by two records, a part already fitted, or a record that is not an
    attachment of the named weapon. The block is rebuilt through money.Save.to_bytes(), which only
    accepts a block that round-trips byte-exact, and the result is read back before it is returned.
    """
    if isinstance(part, bool) or not isinstance(part, int) or not 0 <= part <= 0xffffffff:
        raise ValueError('Choose a valid attachment ID')
    part = _u32(part)
    want = None
    for w in loadouts(data)['loadouts']:
        if w['character'] == character and w['row'] == row:
            want = w
            break
    if want is None:
        raise ValueError('That weapon is not in this save; reopen the Player tab')
    here = next((p for p in want['parts'] if p['index'] == index), None)
    if here is None:
        raise ValueError('That part is not on this weapon; reopen the Player tab')
    if here['part'] == part:
        return data, {'changed': False}
    if here['note']:
        raise ValueError('Two parts share this position; it is left unchanged')
    if part not in {o['part'] for o in here['options']}:
        raise ValueError('That option is not offered for this position')

    save = money.Save(data)
    inv = save.inventories.get(_INV.get(character))
    if inv is None:
        raise ValueError('This save has no inventory for %s' % character)
    items = money._arr(inv.raw[MAIN_TABLE][F_ITEM])
    if not 0 <= index < len(items) or _u32(items[index]) != here['part']:
        raise ValueError('The weapon list is out of date; reopen the Player tab')
    was = items[index]
    items[index] = part - 2 ** 32 if (isinstance(was, int) and was < 0 and part >= 2 ** 31) else part
    out = save.to_bytes()

    for w in loadouts(out)['loadouts']:
        if w['character'] == character and w['row'] == row:
            if any(p['index'] == index and p['part'] == part for p in w['parts']):
                return out, {'changed': True, 'weapon': w['weapon_name'], 'label': here['label'],
                             'from': here['name'], 'to': part_name(part)}
    raise ValueError('The edit did not read back correctly; nothing was written')
