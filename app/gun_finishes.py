"""Every finish (kit) and extra part for the guns a character owns, as saves hold them.

A gun row (weapons list) has its kits as main-list children at the gun's kit slot: the kit in use is
equipped, other owned finishes are not. A kit's parts are main-list children of the kit: fitted parts
are equipped, owned spares are not. gun-finishes.json lists, per gun, the kit slot and every kit seen
under it, and per kit every part seen under it, across 102 game and community saves. Missing kits and
parts are added unequipped, so nothing fitted or in use changes. Only the two characters' inventories
change (one block).
"""
import json, os
import gta6_money as money
import weapons as w
import car_care as cc
from clothing import _walk
from save_blocks import block, records as block_records

QTY, FLAG = '$0xe3fead7a', '$0x63b44f39'
WHO = {0: 'Lucia', 1: 'Jason'}
_DATA = None


def data_file():
    global _DATA
    if _DATA is None:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gun-finishes.json'), encoding='utf-8') as f:
            _DATA = json.load(f)
    return _DATA


def _plan(raw):
    d = data_file(); rows, _, reg = _walk(raw)
    kids = {}
    for r in rows: kids.setdefault(reg[r['data'][w.PARENT]], []).append(r)
    todo = []
    for g in rows:
        if g['table'] != 3: continue
        gun = g['data'][w.SPEC] & 0xffffffff; spec = d['kits'].get(str(gun))
        if not spec: continue
        slot, kit_items = spec
        mine = [k for k in kids.get(g['data'][w.ID], []) if k['data'][w.CAT] & 0xffffffff == slot]
        have = {k['data'][w.SPEC] & 0xffffffff for k in mine}
        new_kits = [k for k in kit_items if k not in have]
        new_parts = []
        for k in mine:
            ki = k['data'][w.SPEC] & 0xffffffff
            owned = {p['data'][w.SPEC] & 0xffffffff for p in kids.get(k['data'][w.ID], [])}
            new_parts += [(k['data'][w.ID], p, s) for p, s in d['parts'].get(str(ki), []) if p not in owned]
        if new_kits or new_parts: todo.append((g, slot, new_kits, new_parts))
    return todo


def read(data):
    save = money.Save(data); out = []
    for n, who in WHO.items():
        inv = save.inventories.get(n)
        if inv is None: continue
        try: todo = _plan(inv.raw)
        except ValueError as e: out.append({'who': who, 'problem': str(e)}); continue
        out.append({'who': who, 'guns': len(todo), 'finishes': sum(len(t[2]) for t in todo), 'parts': sum(len(t[3]) for t in todo)})
    return {'characters': out}


def apply(data, who=None, parts=False):
    """Kits (finishes) always; spare parts only with parts=True (thousands of rows)."""
    data, _ = cc.repair_order(data); original = data
    save = money.Save(data); invs = save.block[money.K_ROOT][money.K_PARENT][money.K_INVENTORIES]
    used = w._all_ids(invs); report = []
    for n, name in WHO.items():
        if who and who.lower() != name.lower(): continue
        inv = save.inventories.get(n)
        if inv is None: continue
        raw = inv.raw; added_k = added_p = 0
        for g, slot, new_kits, new_parts in _plan(raw):
            for kit in new_kits:
                cc._insert_child(raw, g['data'][w.ID], cc.MAIN, {w.SPEC: kit, w.CAT: slot, QTY: 1, FLAG: False}, used); added_k += 1
            for parent, part, pslot in (new_parts if parts else []):
                cc._insert_child(raw, parent, cc.MAIN, {w.SPEC: part, w.CAT: pslot, QTY: 1, FLAG: False}, used); added_p += 1
        # parts of the kits just added
        for g, slot, new_kits, new_parts in (_plan(raw) if parts else []):
            for parent, part, pslot in new_parts:
                cc._insert_child(raw, parent, cc.MAIN, {w.SPEC: part, w.CAT: pslot, QTY: 1, FLAG: False}, used); added_p += 1
        if added_k or added_p: report.append({'who': name, 'finishes': added_k, 'parts': added_p})
    if not report: raise ValueError('Every gun already has every known finish%s; nothing changed' % (' and part' if parts else ''))
    out = save.to_bytes(); code = save.records[save.block_no][0]
    for r in block_records(original):
        if r[0] != code and block(out, r[0]) != block(original, r[0]): raise ValueError('An unrelated block changed; nothing was saved')
    left = [c for c in read(out)['characters'] if (not who or c['who'].lower() == who.lower()) and (c.get('finishes') or (parts and c.get('parts')))]
    if left: raise ValueError('Gun finishes failed read-back; nothing was saved')
    return out, {'characters': report}
