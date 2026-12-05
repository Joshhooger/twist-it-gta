"""Ammunition each character carries, per type.

Ammo is an ordinary inventory item: a row in inventory 0 (Lucia) or 1 (Jason) whose item id is the
JOAAT of 'ammo_<type>' and whose slot is the JOAAT of 'slotid_ammo'. The quantity column is the
number of rounds. This module fills existing rows. weapon_inventory_fixes separately adds missing ordinary ammo
using validated inventory rows and the character root.

A full load is what the game itself refills to and will not sell past. The game clips anything
higher when it loads the save, so this module only edits recognized types with known full-load
caps. Unknown inventory types are not guessed or inserted.

Confirmed on the tester slot 4 (2026-11-27): Lucia carries 9 types, Jason 12, at values matching a
normal refill (pistol 100, rifle 300, sniper 80, marksman 120, mg 200).
"""
import importlib.util, os

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


money = _load('gta6_money')

TYPES = ('pistol', 'revolver', 'smg', 'rifle', 'shotgun', 'sniper', 'marksman', 'mg', 'minigun',
         'sporting', 'thrown_grenade', 'thrown_bomb', 'launched_rpg', 'launched_spear',
         'molotov', 'thrown_flashbang', 'launched_homing', 'launched_grenade',
         'launched_grenade_smoke', 'special_stun', 'special_flare', 'sports_tennis_ball',
         'rifle_rubber', 'pistol_rubber', 'shotgun_bag', 'sniper_non_lethal', 'fuel')
LABEL = {'pistol': 'Pistol', 'revolver': 'Revolver', 'smg': 'SMG', 'rifle': 'Rifle',
         'shotgun': 'Shotgun', 'sniper': 'Sniper', 'marksman': 'Marksman', 'mg': 'Machine gun',
         'minigun': 'Minigun', 'sporting': 'Sporting', 'thrown_grenade': 'Grenades',
         'thrown_bomb': 'Sticky bombs', 'launched_rpg': 'RPG', 'launched_spear': 'Speargun',
         'molotov': 'Molotovs', 'thrown_flashbang': 'Flashbangs', 'launched_homing': 'Homing rocket',
         'launched_grenade': 'Grenade launcher', 'launched_grenade_smoke': 'Smoke grenades',
         'special_stun': 'Stun rounds', 'special_flare': 'Flares',
         'sports_tennis_ball': 'Tennis balls', 'rifle_rubber': 'Rifle (rubber)',
         'pistol_rubber': 'Pistol (rubber)', 'shotgun_bag': 'Shotgun (beanbag)',
         'sniper_non_lethal': 'Sniper (non-lethal)', 'fuel': 'Fuel'}
FULL = {'pistol': 100, 'shotgun': 100, 'marksman': 120, 'rifle': 300, 'sniper': 80,
        'revolver': 100, 'smg': 300, 'mg': 200, 'minigun': 300, 'sporting': 200,
        # read off a save carrying all 28 types at a full load (2026-11-28)
        'launched_rpg': 5, 'launched_homing': 5, 'molotov': 5, 'thrown_bomb': 5,
        'thrown_grenade': 5, 'thrown_flashbang': 5, 'launched_grenade': 12,
        'launched_grenade_smoke': 12, 'special_stun': 12, 'special_flare': 6,
        'launched_spear': 10, 'sports_tennis_ball': 8, 'rifle_rubber': 300,
        'pistol_rubber': 100, 'shotgun_bag': 100, 'sniper_non_lethal': 80, 'fuel': 1000}
assert set(TYPES) == set(FULL), "Every recognized ammunition type must have a known cap"
WHO = {0: 'Lucia', 1: 'Jason'}


class AmmoError(ValueError):
    pass


def joaat(s):
    h = 0
    for c in s.lower():
        h = (h + ord(c)) & 0xffffffff
        h = (h + (h << 10)) & 0xffffffff
        h ^= h >> 6
    h = (h + (h << 3)) & 0xffffffff
    h ^= h >> 11
    h = (h + (h << 15)) & 0xffffffff
    return h


ITEMS = {joaat('ammo_' + t): t for t in TYPES}
assert joaat('ammo_launched_spear') == 0x785b097b   # the id the speargun row carries
SLOT = joaat('slotid_ammo')


def _rows(save):
    out = []
    for n, inv in sorted(save.inventories.items()):
        if n not in WHO:
            continue
        for i in range(len(inv.id2)):
            t = ITEMS.get(inv.id2[i] & 0xffffffff)
            if t is None or (inv.id3[i] & 0xffffffff) != SLOT:
                continue
            out.append({'inv': n, 'who': WHO[n], 'index': i, 'type': t, 'label': LABEL.get(t, t),
                        'value': inv.value[i], 'full': FULL[t],
                        'max': FULL[t], 'known': True})
    out.sort(key=lambda r: (r['inv'], r['label']))
    return out


def read(data):
    return {'ammo': _rows(money.Save(data)), 'unknown_max': None}


def set_ammo(data, changes):
    """changes: [{'inv', 'index', 'value'}]. Only existing rows; never past a known full load."""
    if not changes:
        raise AmmoError('Nothing to change')
    save = money.Save(data)
    by = {(r['inv'], r['index']): r for r in _rows(save)}
    report = []
    for ch in changes:
        key = (int(ch['inv']), int(ch['index']))
        r = by.get(key)
        if r is None:
            raise AmmoError('That ammunition row is not in this save; reopen the tab')
        v = ch['value']
        if isinstance(v, bool) or not isinstance(v, int) or not 0 <= v <= r['max']:
            raise AmmoError('%s for %s must be 0 to %d%s' % (r['label'], r['who'], r['max'],
                            '' if r['known'] else ' (a full load for this type is not known)'))
        if v == r['value']:
            continue
        save.inventories[r['inv']].value[r['index']] = v
        report.append({'who': r['who'], 'label': r['label'], 'from': r['value'], 'to': v})
    if not report:
        raise AmmoError('Those amounts are already set')
    out = save.to_bytes()
    after = {(r['inv'], r['index']): r['value'] for r in _rows(money.Save(out))}
    for ch in changes:
        if after.get((int(ch['inv']), int(ch['index']))) != ch['value']:
            raise AmmoError('The ammunition did not read back correctly; nothing was written')
    return out, report


def fill(data, inv=None):
    """Top every row with a known full load up to it. Rows without a known full load are left."""
    rows = [r for r in _rows(money.Save(data))
            if r['known'] and r['value'] < r['full'] and (inv is None or r['inv'] == inv)]
    if not rows:
        raise AmmoError('Every type with a known full load is already full')
    return set_ammo(data, [{'inv': r['inv'], 'index': r['index'], 'value': r['full']} for r in rows])
