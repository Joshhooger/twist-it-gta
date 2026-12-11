"""Fit one compatible gun part, including an empty slot, without discarding owned spares.

Uses Twist It's captured per-kit (part, slot) data. A hash name is only a label;
it never grants compatibility. Unknown or ambiguous active kits are left alone.
"""
import json, os, re
import gta6_money as money
import weapons as w
import gun_finishes as finishes
import car_care as cc
from save_blocks import block, records

FLAG = '$0x63b44f39'
QTY = '$0xe3fead7a'
_NAMES = None


def names():
    global _NAMES
    if _NAMES is None:
        with open(os.path.join(os.path.dirname(__file__), 'mod-names.json'), encoding='utf-8') as f:
            _NAMES = json.load(f)['names']
    return _NAMES


def token(value):
    # Collision candidates are not promoted into a single asserted name.
    s = names().get(str(value & 0xffffffff), '')
    from clothing import _joaat
    if re.fullmatch(r'[a-z0-9_]+', s) and _joaat(s) == value & 0xffffffff:return s
    from hash_names import token as reference_token
    return reference_token(value, 'weaponmod_') or reference_token(value, 'slotid_weaponmod_')


def words(s):
    short = {'hguard': 'handguard', 'pgrip': 'grip', 'rcvr': 'receiver', 'mag': 'magazine',
             'forend': 'fore-end', 'sris': 'stock riser', 'foregrip': 'foregrip'}
    return ' '.join(short.get(p, p) for p in s.split('_')).capitalize()


def part_label(part):
    from weapon_mods import PARTS, _text
    label = PARTS.get(part, (None, ''))[1] or _text(part)
    if label:
        return label, False
    from hash_names import label as reference_label
    reference = reference_label(part, 'weaponmod_')
    if reference:
        return reference, True
    s = token(part)
    if s.startswith('weaponmod_'):
        return words('_'.join(s.split('_')[3:])), True
    return 'Part %08X' % part, True


def slot_label(slot, parts):
    from weapon_mods import PARTS, CATEGORIES
    s = token(slot)
    if s.startswith('slotid_weaponmod_'):
        return words('_'.join(s.split('_')[4:]))
    cats = {PARTS[p][0] for p in parts if p in PARTS}
    if len(cats) == 1:
        return CATEGORIES.get(next(iter(cats)), 'Part slot')
    return 'Part slot %08X' % slot


def _views(data):
    save = money.Save(data)
    d = finishes.data_file()
    views = []
    for group, inv in sorted(save.inventories.items()):
        if group not in (0, 1):
            continue
        raw = inv.raw
        rows = w.check(raw)
        reg = w.arr(raw[w.REG])
        kids = {}
        for r in rows:
            # Preserve all 64 bits of instance identity.
            kids.setdefault(reg[r['data'][w.PARENT]], []).append(r)
        for gun in [r for r in rows if r['table'] == 3]:
            spec = gun['data'][w.SPEC] & 0xffffffff
            definition = d['kits'].get(str(spec))
            from weapon_mods import WEAPON_PARTS, options as legacy_options
            kit_slot, allowed_kits = definition if definition else (None, WEAPON_PARTS)
            kits = [k for k in kids.get(gun['data'][w.ID], []) if k['table'] == 1
                    and (kit_slot is None or k['data'][w.CAT] & 0xffffffff == kit_slot)
                    and k['data'][w.SPEC] & 0xffffffff in allowed_kits and k['data'].get(FLAG) is True]
            if len(kits) != 1:
                continue
            kit = kits[0]
            kit_item = kit['data'][w.SPEC] & 0xffffffff
            choices = {}
            for part, slot in d['parts'].get(str(kit_item), []):
                choices.setdefault(slot, set()).add(part)
            children = kids.get(kit['data'][w.ID], [])
            if not choices and kit_item in WEAPON_PARTS:
                # Retain the older per-weapon category swaps; do not infer empty slots.
                for child in children:
                    if child['table'] != 1:
                        continue
                    p = child['data'][w.SPEC] & 0xffffffff
                    available = legacy_options(kit_item, p)
                    if available:
                        choices.setdefault(child['data'][w.CAT] & 0xffffffff, set()).update([p, *[o['part'] for o in available]])
            if not choices:
                continue
            slots = []
            for slot, compatible in choices.items():
                here = [r for r in children if r['table'] == 1 and r['data'][w.CAT] & 0xffffffff == slot]
                fitted = [r for r in here if r['data'].get(FLAG) is True]
                unsafe = len(fitted) > 1 or any(r['data'][w.SPEC] & 0xffffffff not in compatible
                         or r['data'].get(QTY) != 1 or type(r['data'].get(FLAG)) is not bool
                         or kids.get(r['data'][w.ID]) for r in here)
                current = fitted[0] if len(fitted) == 1 else None
                current_part = current['data'][w.SPEC] & 0xffffffff if current else None
                opts = []
                if not unsafe:
                    for part in sorted(compatible):
                        if part == current_part:
                            continue
                        # Duplicate ownership or nested parts need a more specific handler.
                        own = [r for r in here if r['data'][w.SPEC] & 0xffffffff == part]
                        if len(own) > 1 or any(kids.get(r['data'][w.ID]) for r in own):
                            continue
                        label, internal = part_label(part)
                        opts.append({'part': part, 'name': label, 'internalName': internal, 'owned': bool(own)})
                label, internal = part_label(current_part) if current_part is not None else ('Empty', False)
                slots.append({'slot': slot, 'index': current['position'] if current else None,
                              'part': current_part, 'name': label, 'internalName': internal,
                              'label': slot_label(slot, compatible), 'options': sorted(opts, key=lambda o: (o['internalName'], o['name'], o['part'])),
                              'note': 'Conflicting parts; left unchanged' if unsafe else '', 'fitted': current is not None})
            from weapon_mods import _text
            views.append({'character': w.NAMES[group], 'row': gun['position'], 'weapon': spec,
                          'key': w.NAMES[group] + ':' + str(gun['data'][w.ID]),
                          'weapon_name': _text(spec) or ('Weapon %08X' % spec), 'parts': sorted(slots, key=lambda p: p['label']),
                          'kit': kit_item, 'kitId': kit['data'][w.ID], '_group': group, '_gunId': gun['data'][w.ID]})
    return save, views


def loadouts(data):
    _, views = _views(data)
    return {'loadouts': [{k: v for k, v in x.items() if not k.startswith('_') and k != 'kitId'} for x in views]}


def fit(data, character, row, slot, part, expected_index=None):
    if any(isinstance(v, bool) or not isinstance(v, int) or not 0 <= v <= 0xffffffff for v in (slot, part)):
        raise ValueError('Choose a compatible part from the list')
    save, views = _views(data)
    gun = next((g for g in views if g['character'] == character and g['row'] == row), None)
    if gun is None:
        raise ValueError('This gun has no supported active kit; reopen its parts')
    position = next((p for p in gun['parts'] if p['slot'] == slot), None)
    if position is None or position['index'] != expected_index:
        raise ValueError('The gun changed; reopen its parts')
    if position['part'] == part:
        return data, {'changed': False}
    choice = next((p for p in position['options'] if p['part'] == part), None)
    if choice is None:
        raise ValueError('That part does not fit this slot of this gun')
    raw = save.inventories[gun['_group']].raw
    # Fit is one undoable operation. Repair only this inventory's ordering, preserving rows.
    from clothing import _walk
    _walk(raw, repair=True)
    rows = w.rows(raw)
    reg = w.arr(raw[w.REG])
    here = [r for r in rows if r['table'] == 1 and reg[r['data'][w.PARENT]] == gun['kitId']
            and r['data'][w.CAT] & 0xffffffff == slot]
    target = next((r for r in here if r['data'][w.SPEC] & 0xffffffff == part), None)
    flags = w.arr(raw[w.TABLES[0]][FLAG])
    for r in here:
        flags[r['position']] = target is not None and r['position'] == target['position']
    if target is None:
        invs = save.block[money.K_ROOT][money.K_PARENT][money.K_INVENTORIES]
        cc._insert_child(raw, gun['kitId'], w.TABLES[0], {w.SPEC: part, w.CAT: slot, QTY: 1, FLAG: True}, w._all_ids(invs))
    after = save.to_bytes()
    check = next((g for g in _views(after)[1] if g['_gunId'] == gun['_gunId'] and g['character'] == character), None)
    checked = next((p for p in check['parts'] if p['slot'] == slot), None) if check else None
    if checked is None or checked['part'] != part or checked['note']:
        raise ValueError('The fitted part failed verification; nothing was saved')
    code = save.records[save.block_no][0]
    for r in records(data):
        if r[0] != code and block(after, r[0]) != block(data, r[0]):
            raise ValueError('An unrelated block changed; nothing was saved')
    for n, inv in money.Save(data).inventories.items():
        if n != gun['_group'] and inv.raw != money.Save(after).inventories[n].raw:
            raise ValueError('Another character changed; nothing was saved')
    return after, {'changed': True, 'weapon': gun['weapon_name'], 'label': position['label'],
                   'from': position['name'], 'to': choice['name'], 'added': target is None}
