"""Remove a selected owned weapon and descendants; keep shop availability and mission state."""
import copy, json, re
from pathlib import Path
import weapons as w
from save_blocks import replace
from stat_names_data import NAMES
from stat_names_extra import EXTRA_NAMES

UNARMED = 0x5595784f
MEDIATOR = 0xe685e32f
TOKENS = {int(k) & 0xffffffff: str(v).lower() for k, v in {**NAMES, **EXTRA_NAMES}.items()}
CATALOG = json.loads((Path(__file__).parent / 'weapon-catalog.json').read_text(encoding='utf-8'))


def _inventory(data):
    for rec in w._blocks(data):
        raw = data[rec[3]:rec[3] + rec[4]]
        if b'"$0xd3f59a5e"' in raw:
            obj = json.loads(raw)
            invs = obj['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']
            return rec[0], raw, obj, invs
    raise ValueError('No supported inventory')


def _character(inv):
    roles = [r['data'][w.CAT] & 0xffffffff for r in w.rows(inv) if r['table'] == 5 and r['data'][w.SPEC] & 0xffffffff == w.CHAR_SPEC and r['data'][w.CAT] & 0xffffffff in w.ROLE_CHAR]
    if len(roles) != 1: return None
    return 'lucia' if roles[0] == w.ROLE_CHAR[0] else 'jason'


def _tree(inv, roots):
    rows = w.check(inv); reg = w.arr(inv[w.REG]); children = {}
    for row in rows: children.setdefault(reg[row['data'][w.PARENT]], []).append(row)
    gone, pending = set(), list(roots)
    while pending:
        uid = pending.pop()
        if uid in gone: continue
        gone.add(uid)
        for row in children.get(uid, []):
            if row['table'] not in (1, 3):
                raise ValueError('This weapon links to unsupported inventory data; nothing removed')
            pending.append(row['data'][w.ID])
        if len(gone) > 4096: raise ValueError('Weapon branch is unexpectedly large')
    return gone


def read(data):
    _, _, _, invs = _inventory(data); out = []; seen = set()
    for index, inv in enumerate(invs[:2]):
        who = _character(inv)
        if who is None: continue
        if who in seen: raise ValueError('Character inventories are ambiguous')
        seen.add(who); problem = ''
        try:
            rows = w.check(inv)
            if any(token & 15 not in range(1, 6) for token in w.arr(inv[w.INDEX])): raise ValueError('Unsupported inventory index token')
        except ValueError as e:
            problem = str(e); rows = w.rows(inv)
        reg = w.arr(inv[w.REG]); roots = [r for r in rows if r['table'] == 5 and r['data'][w.SPEC] & 0xffffffff == w.CHAR_SPEC and r['data'][w.CAT] & 0xffffffff == w.ROLE_CHAR[0 if who == 'lucia' else 1]]
        char_id = roots[0]['data'][w.ID]
        containers = {r['data'][w.ID] for r in rows if w.ident(r) == w.CONTAINER and 0 <= r['data'][w.PARENT] < len(reg) and reg[r['data'][w.PARENT]] == char_id}
        candidates = {}
        for row in rows:
            spec = row['data'][w.SPEC] & 0xffffffff
            parent = row['data'][w.PARENT]
            if row['table'] != 3 or not 0 <= parent < len(reg) or reg[parent] not in containers | {char_id} or row['data'][w.CAT] & 0xffffffff not in CATALOG['categories']: continue
            candidates.setdefault(spec, []).append(row['data'][w.ID])
        weapons = []
        for spec, ids in candidates.items():
            token = TOKENS.get(spec, '')
            group = 'handgun' if token.startswith(('weaponspec_pistol_', 'weaponspec_revolver_')) else 'longarm' if token.startswith(('weaponspec_shotgun_', 'weaponspec_tacrifle_')) else 'other'
            reason = problem or ('Unarmed is protected' if spec == UNARMED else '')
            descendants = 0
            if not reason:
                try: descendants = len(_tree(inv, ids)) - len(ids)
                except ValueError as e: reason = str(e)
            weapons.append({'spec': '%08x' % spec, 'name': CATALOG['recipes'].get('%08x' % spec, TOKENS.get(spec) or 'Weapon %08X' % spec), 'group': group, 'copies': len(ids), 'attachments': descendants, 'removable': not reason, 'reason': reason, 'gearUpSuggested': spec == MEDIATOR})
        out.append({'key': who, 'name': who.title(), 'inventory': index, 'weapons': sorted(weapons, key=lambda r: r['name']), 'problem': problem})
    return {'characters': out, 'risk': 'experimental', 'note': 'Removes selected weapon ownership and attachments. Other weapons, ammunition, shop availability and mission progress stay unchanged.'}


def remove(data, character, spec):
    if character not in ('jason', 'lucia') or not isinstance(spec, str) or not re.fullmatch('[0-9a-fA-F]{8}', spec): raise ValueError('Choose an owned weapon and character')
    ident = int(spec, 16)
    if ident == UNARMED: raise ValueError('Unarmed cannot be removed')
    info = read(data); chars = [r for r in info['characters'] if r['key'] == character]
    if len(chars) != 1: raise ValueError('Character inventory not found')
    matches = [r for r in chars[0]['weapons'] if r['spec'] == spec.lower() and r['removable']]
    if len(matches) != 1: raise ValueError('This weapon is not safely removable; show weapons again')
    code, raw, obj, invs = _inventory(data)
    if w.dumps(obj) != raw: raise ValueError('Inventory cannot be rewritten without changing its layout')
    ci = chars[0]['inventory']; inv = invs[ci]; original = copy.deepcopy(inv); original_other = copy.deepcopy(invs[:ci] + invs[ci + 1:])
    old_rows = w.check(inv); old_reg = list(w.arr(inv[w.REG])); old_index = list(w.arr(inv[w.INDEX]))
    role = w.ROLE_CHAR[0 if character == 'lucia' else 1]
    char_id = next(r['data'][w.ID] for r in old_rows if r['table'] == 5 and r['data'][w.SPEC] & 0xffffffff == w.CHAR_SPEC and r['data'][w.CAT] & 0xffffffff == role)
    containers = {r['data'][w.ID] for r in old_rows if w.ident(r) == w.CONTAINER and old_reg[r['data'][w.PARENT]] == char_id}
    roots = [r['data'][w.ID] for r in old_rows if r['table'] == 3 and r['data'][w.SPEC] & 0xffffffff == ident and r['data'][w.CAT] & 0xffffffff in CATALOG['categories'] and old_reg[r['data'][w.PARENT]] in containers | {char_id}]
    gone = _tree(inv, roots)
    surviving = [r for r in old_rows if r['data'][w.ID] not in gone]
    removed_specs = {r['data'][w.SPEC] & 0xffffffff for r in old_rows if r['data'][w.ID] in gone}
    kept_specs = {r['data'][w.SPEC] & 0xffffffff for r in surviving}
    kept_register = [i for i, uid in enumerate(old_reg) if uid not in gone]
    register_map = {old: new for new, old in enumerate(kept_register)}
    row_maps = {}
    for ti, table in enumerate(w.TABLES, 1):
        if table not in inv: continue
        ids = w.optional(inv[table][w.ID]); keep = [i for i, uid in enumerate(ids) if uid not in gone]
        if not ids:
            row_maps[ti] = {}
            continue
        row_maps[ti] = {old: new for new, old in enumerate(keep)}
        for column in inv[table].values():
            values = w.arr(column); values[:] = [values[i] for i in keep]
        parents = w.arr(inv[table][w.PARENT])
        for i, parent in enumerate(parents):
            if parent not in register_map: raise ValueError('Removal would detach another item')
            parents[i] = register_map[parent]
    w.arr(inv[w.REG])[:] = [old_reg[i] for i in kept_register]
    index = []
    for token in old_index:
        table, row = token & 15, token >> 4
        if table not in row_maps: raise ValueError('Unsupported inventory index')
        if row in row_maps[table]: index.append((row_maps[table][row] << 4) | table)
    w.arr(inv[w.INDEX])[:] = index
    if w.ROSTER in inv:
        roster = w.arr(inv[w.ROSTER])
        def item(v): return int(v['$data'], 16) if isinstance(v, dict) else v & 0xffffffff
        roster[:] = [v for v in roster if item(v) not in removed_specs - kept_specs]
    after_rows = w.check(inv); after_by = {r['data'][w.ID]: r for r in after_rows}; new_reg = w.arr(inv[w.REG])
    for row in old_rows:
        uid = row['data'][w.ID]
        if uid in gone:
            if uid in after_by: raise ValueError('A removed item remained')
            continue
        got = after_by.get(uid)
        if got is None or got['table'] != row['table'] or {k: v for k, v in got['data'].items() if k != w.PARENT} != {k: v for k, v in row['data'].items() if k != w.PARENT} or new_reg[got['data'][w.PARENT]] != old_reg[row['data'][w.PARENT]]:
            raise ValueError('An unrelated inventory item changed; nothing saved')
    if invs[:ci] + invs[ci + 1:] != original_other: raise ValueError('Another character changed')
    result = replace(data, {code: w.dumps(obj)})
    readback = read(result); remaining = next(r for r in readback['characters'] if r['key'] == character)
    if any(r['spec'] == spec.lower() for r in remaining['weapons']): raise ValueError('Weapon removal did not read back')
    return result, {'character': character.title(), 'weapon': matches[0]['name'], 'copiesRemoved': len(roots), 'attachmentsRemoved': len(gone) - len(roots), 'otherInventoryRowsPreserved': True, 'otherCharactersPreserved': True, 'shopAvailabilityPreserved': True, 'missionProgressPreserved': True, 'gameTested': False}
