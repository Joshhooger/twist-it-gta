"""Semantic, opt-in transfer between decoded slots. No account or whole-block copying."""
import copy, hashlib, json, math
from pathlib import Path
import gta6_money as money
import weapons as w
import stats_named as stats
import levels, ammo, clothing, progress, extras, gta6_player, weapon_mods
from save_blocks import replace


def inventory(data):
    for _, _, _, off, size in w._blocks(data):
        raw = data[off:off + size]
        if b'"$0xd3f59a5e"' in raw:
            return json.loads(raw)['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']
    raise ValueError('No supported inventory')


def weapon_library(data):
    invs = inventory(data)
    result = {'column_schema': {}, 'weapons': {}}
    names = json.loads((Path(__file__).parent / 'weapon-catalog.json').read_text(encoding='utf-8'))['recipes']
    for ci, inv in enumerate(invs[:2]):
        rs = w.check(inv)
        reg = w.arr(inv[w.REG])
        chars = [r for r in rs if r['table'] == 5 and r['data'][w.SPEC] & 0xffffffff == w.CHAR_SPEC and r['data'][w.CAT] & 0xffffffff == w.ROLE_CHAR[ci]]
        if len(chars) != 1:
            continue
        char = chars[0]['data'][w.ID]
        containers = {r['data'][w.ID] for r in rs if w.ident(r) == w.CONTAINER and reg[r['data'][w.PARENT]] == char}
        children = {}
        for r in rs:
            children.setdefault(reg[r['data'][w.PARENT]], []).append(r)
        for root in (r for r in rs if r['table'] == 3):
            parent = reg[root['data'][w.PARENT]]
            role = 'character' if parent == char else 'container' if parent in containers else None
            if role is None:
                continue
            rows, visited = [], set()
            def visit(row, par):
                uid = row['data'][w.ID]
                if uid in visited or len(rows) > 512 or row['table'] not in (1, 3):
                    raise ValueError('Unsupported weapon tree; no copy made')
                visited.add(uid)
                index = len(rows)
                rows.append({'table': row['table'], 'parent': par, 'data': {k: v for k, v in row['data'].items() if k not in (w.ID, w.PARENT)}})
                for child in children.get(uid, []):
                    visit(child, index)
            visit(root, role)
            spec = root['data'][w.SPEC] & 0xffffffff
            key = '%08x:%d:%d' % (spec, ci, root['position'])
            result['weapons'][key] = {'spec': '0x%08x' % spec, 'character': ci, 'label': names.get('%08x' % spec, 'Weapon %08X' % spec), 'root_role': role, 'rows': rows}
        for table in (w.TABLES[0], w.TABLES[2]):
            schema = {k: ({a: b for a, b in v.items() if a != '$data'} if isinstance(v, dict) else 'bare') for k, v in inv[table].items()}
            if table in result['column_schema'] and schema != result['column_schema'][table]:
                raise ValueError('Character inventory schemas differ')
            result['column_schema'][table] = schema
    return result


def stat_key(r):
    if None in (r['stat_hash'], r['item_hash'], r['scope_hash']):
        return None
    return '%s:%08x:%08x:%08x' % (r['table'], r['stat_hash'], r['item_hash'], r['scope_hash'])


def profile(data):
    relationship, criminal = [], []
    for rec in w._blocks(data):
        text = data[rec[3]:rec[3] + rec[4]].decode('utf-8')
        if '"$0x749dbb9e"' in text:
            relationship.extend(int(m.group(2)) for m in gta6_player.RE_REL.finditer(text))
        if '"$0xdad204f6"' in text:
            criminal.extend(float(m.group(2)) for m in gta6_player.RE_CRIMINAL.finditer(text))
    return relationship, criminal


def unlock_weapon(target, source, entry):
    """Transfer only selected tree's already-owned unlock/roster IDs, never unlock all guns."""
    candidates = {int(entry['spec'], 16)} | {r['data'][w.SPEC] & 0xffffffff for r in entry['rows']}
    source_flags, source_roster = {}, set()
    ci = entry['character']
    for rec in w._blocks(source):
        raw = source[rec[3]:rec[3] + rec[4]]
        if ('"' + w.UNLOCK_ROOT + '"').encode() in raw:
            cats = json.loads(raw)['$0x7a47cb05'][w.UNLOCK_ROOT][w.UNLOCK_CATS]
            for cat in cats:
                if cat.get(w.UNLOCK_CAT) == 5:
                    source_flags.update({i & 0xffffffff: f for i, f in zip(w.arr(cat[w.UNLOCK_IDS]), w.arr(cat[w.UNLOCK_FLAGS])) if i & 0xffffffff in candidates and f})
    inv = inventory(source)[ci]
    for value in w.optional(inv.get(w.ROSTER)):
        ident = int(value['$data'], 16) if isinstance(value, dict) else value & 0xffffffff
        if ident in candidates: source_roster.add(ident)
    edits = {}
    for rec in w._blocks(target):
        raw = target[rec[3]:rec[3] + rec[4]]
        if ('"' + w.UNLOCK_ROOT + '"').encode() in raw:
            obj = json.loads(raw)
            if w.dumps(obj) != raw: raise ValueError('Unlock metadata does not round-trip; no copy made')
            cats = [c for c in obj['$0x7a47cb05'][w.UNLOCK_ROOT][w.UNLOCK_CATS] if c.get(w.UNLOCK_CAT) == 5]
            if len(cats) != 1: raise ValueError('Weapon unlock metadata is ambiguous')
            ids, flags = w.arr(cats[0][w.UNLOCK_IDS]), w.arr(cats[0][w.UNLOCK_FLAGS])
            if len(ids) != len(flags): raise ValueError('Malformed unlock metadata')
            for ident, flag in source_flags.items():
                matches = [i for i, v in enumerate(ids) if v & 0xffffffff == ident]
                if len(matches) > 1: raise ValueError('Duplicate weapon unlock')
                if matches: flags[matches[0]] = flags[matches[0]] or flag
                else: ids.append(ident); flags.append(flag)
            edits[rec[0]] = w.dumps(obj)
        if b'"$0xd3f59a5e"' in raw:
            obj = json.loads(raw)
            if w.dumps(obj) != raw: raise ValueError('Inventory metadata does not round-trip')
            inv = obj['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41'][ci]
            if w.ROSTER in inv:
                values = w.arr(inv[w.ROSTER]); current = {int(v['$data'], 16) if isinstance(v, dict) else v & 0xffffffff for v in values}
                sample = values[0] if values else {'$data': '0x00000000'}
                for ident in sorted(source_roster - current):
                    values.append({'$data': '0x%08x' % ident} if isinstance(sample, dict) else ident)
                edits[rec[0]] = w.dumps(obj)
    return replace(target, edits) if edits else target


def indexed(rows, key):
    out = {}
    for r in rows:
        k = key(r)
        if k is not None:
            out.setdefault(k, []).append(r)
    return out


def entries(target, source):
    out, warnings = [], []
    def add(category, key, label, a, b, reason='', detail=''):
        equal = type(a) is type(b) and a == b
        out.append({'id': category + ':' + key, 'category': category, 'label': label, 'source': a, 'target': b, 'different': not equal, 'copyable': not reason and not equal, 'reason': reason or ('Already matches' if equal else ''), 'detail': detail})
    def section(name, fn):
        try: fn()
        except (ValueError, KeyError, IndexError, TypeError, OverflowError, RecursionError) as e:
            warnings.append(name + ': ' + str(e))
    def cash():
        a, b = money.limits(source)[0], money.limits(target)[0]
        add('Money', 'bank', 'Shared bank', a['bank'], b['bank'], '' if b['has_bank_stack_slot'] and 0 <= a['bank'] <= b['max_bank'] else 'Source bank exceeds destination support')
        aa = {r['key']: r for r in money.pocket_cash(source)}
        for r in money.pocket_cash(target):
            q = aa.get(r['key'], {})
            add('Money', r['key'], r['key'].title() + ' pocket cash', q.get('value'), r.get('value'), '' if q.get('available') and r['available'] and q['value'] <= r['max_cash'] else 'Both saves need an existing supported wallet')
    section('Money', cash)
    def skills():
        a = {r['key']: r for r in levels.read(source)['characters']}
        for r in levels.read(target)['characters']:
            for k, value in r['levels'].items():
                q = a[r['key']]['levels'][k]
                add('Levels', r['key'] + ':' + k, r['name'] + ' ' + value['label'], q['level'], value['level'], '' if q['agree'] and value['agree'] and 0 <= q['level'] <= value['max'] else 'Level copies disagree or source is outside supported range', 'Internal level; game displays one higher. Copies both stored level fields.')
    section('Levels', skills)
    def shape():
        a = {r['key']: r for r in levels.read_shape(source)['characters']}
        for r in levels.read_shape(target)['characters']:
            q = a[r['key']]
            add('Body', r['key'], r['name'] + ' body shape', q['value'], r['value'], '' if q['known'] and r['known'] else 'Unknown body shape', q['shape'] + ' → ' + r['shape'])
    section('Body shape', shape)
    def profiles():
        ar, ac = profile(source); br, bc = profile(target)
        add('Profile', 'relationship', 'Shared relationship', ar[0] if len(ar) == 1 else None, br[0] if len(br) == 1 else None, '' if len(ar) == len(br) == 1 and 0 <= ar[0] <= 100 else 'No unambiguous supported relationship value')
        same = len(ac) == len(bc) == 2 and ac[0] == ac[1] and ac[0].is_integer() and 0 <= ac[0] <= 100
        add('Profile', 'criminal', 'Criminal profile (BOTH characters)', ac, bc, '' if same else 'Unequal or unsupported source values; view only', 'Copies the same raw value to both characters. Level boundaries remain unconfirmed.')
    section('Profile', profiles)
    def ammunition():
        a = indexed(ammo.read(source)['ammo'], lambda r: (r['who'], r['type']))
        b = indexed(ammo.read(target)['ammo'], lambda r: (r['who'], r['type']))
        for key, vals in a.items():
            matches = b.get(key, [])
            q = vals[0]; t = matches[0] if len(matches) == 1 else None
            add('Ammo', '%s:%s' % key, q['who'] + ' · ' + q['label'], q['value'], t['value'] if t else None, '' if len(vals) == 1 and t and 0 <= q['value'] <= t['max'] else 'No unique existing destination ammo row or amount exceeds cap')
    section('Ammunition', ammunition)
    def guns():
        a, b = weapon_library(source), weapon_library(target)
        for key, q in a['weapons'].items():
            matches = [v for v in b['weapons'].values() if v['character'] == q['character'] and v['spec'] == q['spec']]
            t = matches[0] if matches else None
            def kit(e):
                return {'parts': len(e['rows']) - 1, 'kit': hashlib.sha256(json.dumps(e['rows'],sort_keys=True).encode()).hexdigest()[:12]}
            names = [weapon_mods.part_name(r['data'][w.SPEC] & 0xffffffff) for r in q['rows'][1:] if r['table'] == 1]
            add('Weapons', key, w.NAMES[q['character']] + ' · ' + q['label'], kit(q), kit(t) if t else None, 'Already owned; replacing its equipped tree is not supported here' if t else '', 'Source tree: ' + ', '.join(names[:8]) + '. Adds missing weapon and descendants with fresh IDs; existing weapons remain.')
    section('Weapons', guns)
    def outfits():
        a = {r['key']: r for r in clothing.read(source)['characters']}
        for r in clothing.read(target)['characters']:
            for q in a[r['key']]['slots']:
                matches = [v for v in r['slots'] if v['slot'] == q['slot']]
                t = matches[0] if len(matches) == 1 else None
                def signature(data, who, group):
                    raw = clothing.block(data, clothing.APPEARANCE)
                    g = next(g for g in clothing._groups(raw, clothing.ACTORS[who]) if str(g['key']) == str(group))
                    span = clothing.get(g['node'], '$key')
                    payload = raw[g['start']:span[1]] + b'0' + raw[span[2]:g['end']]
                    return hashlib.sha256(payload).hexdigest()[:16]
                av = {'pieces': q['pieces'], 'look': signature(source, r['key'], q['group'])}
                bv = {'pieces': t['pieces'], 'look': signature(target, r['key'], t['group'])} if t else None
                add('Outfits', r['key'] + ':' + str(q['group']), r['name'] + ' slot ' + str(q['slot']) + ' · ' + q['name'], av, bv, '' if t and q['label'] else 'No supported source/destination outfit slot', 'Replaces this destination outfit slot. Missing garments are NOT automatically granted. Experimental.')
        try:
            changed, rep = clothing.add_clothing(target, source, repair=False)
            count = sum(r['garmentsAdded'] for r in rep['characters'])
            add('Clothing', 'both', 'Merge missing garments for BOTH characters', count, 0, '' if changed != target else 'No missing clothing', 'Adds garments for both Lucia and Jason; retains outfits. Experimental. No inventory-order repair.')
        except ValueError as e:
            add('Clothing', 'both', 'Merge missing garments for BOTH characters', None, None, str(e))
    section('Outfits', outfits)
    def checklist():
        a = {r['key']: r for r in progress.read(source)['lines']}
        for r in progress.read(target)['lines']:
            q = a[r['key']]
            add('Progress', r['key'], r['label'], q['count'], r['count'], '' if q['editable'] and r['editable'] else 'Unmapped or coupled progress; view only', 'Copies checklist count and recomputes cached percentages. Does not complete missions or place collectibles.')
    section('Progress', checklist)
    def clock():
        a, b = extras.read(source)['time'], extras.read(target)['time']
        add('World', 'clock', 'Time of day', [a[k] for k in ('hour', 'minute', 'second')], [b[k] for k in ('hour', 'minute', 'second')], '', 'Copies time of day only. Destination date and cooldown timeline are retained.')
    section('World', clock)
    def statistics():
        aa, bb = indexed(stats.read(source), stat_key), indexed(stats.read(target), stat_key)
        # Coupled level/progress rows must go through their dedicated writers.
        protected = {levels.H_CURRENT, levels.H_UPS, levels.H_DOWNS, progress.joaat(progress.PROGRESS_STAT.lower())}
        for spec in progress.LINES:
            if spec[6]: protected.add(progress._hash(spec[6][0]))
        for key, vals in aa.items():
            q = vals[0]; matches = bb.get(key, []); t = matches[0] if len(matches) == 1 else None
            reason = 'No unique matching destination stat' if len(vals) != 1 or t is None else 'Use Levels or Progress: linked fields must be kept together' if q['stat_hash'] in protected else ''
            add('Stats', key, q['label'] + ' · ' + q['who'] + (' · ' + q['item'] if q['item'] else ''), q['value'], t['value'] if t else None, reason, 'Matched by type and stat/item/scope hashes, never row positions. Experimental; may affect game behavior.')
    section('Statistics', statistics)
    def blocks():
        a = {r[0]: source[r[3]:r[3] + r[4]] for r in w._blocks(source)}
        for rec in w._blocks(target):
            k, _, _, off, size = rec; b = target[off:off + size]
            add('Other data', '%08x' % k, 'Block %08X' % k, hashlib.sha256(a[k]).hexdigest()[:16] if k in a else None, hashlib.sha256(b).hexdigest()[:16], 'Raw blocks and account/progression structures are view only')
    section('Other blocks', blocks)
    return {'entries': out, 'warnings': warnings}


def apply(target, source, ids):
    if not isinstance(ids, list) or not 1 <= len(ids) <= 100 or len(set(ids)) != len(ids):
        raise ValueError('Select 1 to 100 distinct supported items')
    preview = {r['id']: r for r in entries(target, source)['entries']}
    if any(k not in preview or not preview[k]['copyable'] for k in ids):
        raise ValueError('A selected item is unsupported, already matches, or changed; compare again')
    result, report = target, []
    for key in ids:
        row = preview[key]; kind, ident = key.split(':', 1)
        if kind == 'Money':
            result = money.edit_bytes(result, bank=row['source']) if ident == 'bank' else money.set_pocket_cash(result, ident, row['source'])
        elif kind == 'Levels':
            who, attr = ident.split(':'); result, _ = levels.set_levels(result, {who: {attr: row['source']}})
        elif kind == 'Body': result, _ = levels.set_shape(result, {ident: row['source']})
        elif kind == 'Ammo':
            who, typ = ident.split(':', 1); rows = [r for r in ammo.read(result)['ammo'] if r['who'] == who and r['type'] == typ]
            if len(rows) != 1: raise ValueError('Ammunition became ambiguous')
            result, _ = ammo.set_ammo(result, [{**rows[0], 'value': row['source']}])
        elif kind == 'Weapons':
            library = weapon_library(source); entry = library['weapons'][ident]; library['weapons'] = {ident: entry}
            result, rep = w.add_all(result, library, characters=(entry['character'],))
            if not any(r['added'] for r in rep): raise ValueError('The selected weapon was not added')
            if any(r.get('repaired_ids') for r in rep): raise ValueError('Shared instance IDs require separate repair; no copy made')
            result = unlock_weapon(result, source, entry)
        elif kind == 'Profile':
            kwargs = {'relationship_value': row['source']} if ident == 'relationship' else {'criminal_value': int(row['source'][0])}
            result, _ = gta6_player.fill(result, health=False, armour=False, skills=False, relationship=ident == 'relationship', criminal=ident == 'criminal', **kwargs)
        elif kind == 'Outfits':
            who, group = ident.split(':', 1)
            a = next(r for r in clothing.read(source)['characters'] if r['key'] == who)
            q = next(r for r in a['slots'] if str(r['group']) == group)
            b = next(r for r in clothing.read(result)['characters'] if r['key'] == who)
            dest = [r for r in b['slots'] if r['slot'] == q['slot']]
            if len(dest) != 1: raise ValueError('Outfit destination became ambiguous')
            result, _ = clothing.copy_outfit(result, source, who, dest[0]['group'], q['group'])
        elif kind == 'Clothing':
            result, _ = clothing.add_clothing(result, source, repair=False)
        elif kind == 'Progress': result, _ = progress.set_line(result, ident, row['source'])
        elif kind == 'World': result, _ = extras.set_time(result, *row['source'])
        elif kind == 'Stats':
            matches = [r for r in stats.read(result) if stat_key(r) == ident]
            if len(matches) != 1: raise ValueError('Statistic became ambiguous')
            q = matches[0]; result = stats.set_value(result, q['table'], q['index'], row['source'], expected=q['value'])
        else: raise ValueError('Unsupported comparison category')
        report.append({'item': row['label'], 'before': row['target'], 'after': row['source']})
    money.Save(result)
    return result, report
