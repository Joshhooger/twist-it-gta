"""Add every weapon in weapons-library.json that a character doesn't already have.

Same method as the in-game-tested imports (2026-11-23): copy each weapon's root row (table 3)
and all its descendant rows (table 1), mint new unique instance IDs, attach the root to this
character's own root or weapon container (by role, never a donor ID), append Items-index
entries, then verify the whole inventory graph. Only same-character library entries are used.
Existing rows, other characters and every other block are left byte-identical.
"""
import copy, json, os, struct
from provenance import allocate as allocate_twist_id

TABLES = ['$0xfc8f2620', '$0x6ebbccb1', '$0xc500ddf4', '$0x9098d12e', '$0x1085013f']
ID, PARENT, SPEC, CAT = '$0xb4bfeab1', '$0xc5730137', '$0xbe8e255c', '$0x12ae4287'
REG, INDEX = '$0xd558e4da', '$0xabb1e011'
ROLE_CHAR = [3735493626, 3497820045]          # Lucia, Jason character-root categories
CHAR_SPEC = 1328661203
CONTAINER = (1, 2049686053, 1610159611)
# Order entries encode (table row << 4) | table; their count is not a 12-bit field.
NAMES = ['Lucia', 'Jason']
LIBRARY_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'weapons-library.json')
_LIBRARY = None


def load_library(path=LIBRARY_PATH):
    global _LIBRARY
    if _LIBRARY is None or path != LIBRARY_PATH:
        with open(path, encoding='utf-8') as f: lib = json.load(f)
        if path != LIBRARY_PATH: return lib
        _LIBRARY = lib
    return _LIBRARY


def arr(v):
    if isinstance(v, list): return v
    if isinstance(v, dict) and isinstance(v.get('$data'), list): return v['$data']
    raise ValueError('Unknown array representation')


def optional(v):
    try: return arr(v)
    except ValueError: return []


def dumps(o):
    return json.dumps(o, separators=(',', ':'), ensure_ascii=False).encode('utf-8')


def rows(inv):
    out = []
    for ti, t in enumerate(TABLES, 1):
        if t not in inv: continue
        cols = {k: optional(v) for k, v in inv[t].items()}
        n = len(cols[ID])
        if any(len(v) != n for v in cols.values()): raise ValueError('Uneven inventory columns')
        for i in range(n): out.append({'table': ti, 'position': i, 'data': {k: v[i] for k, v in cols.items()}})
    return out


def check(inv):
    rs = rows(inv)
    ids = [r['data'][ID] for r in rs]
    if len(ids) != len(set(ids)): raise ValueError('Duplicate instance ID')
    reg, index = arr(inv[REG]), arr(inv[INDEX])
    for ti in range(1, 6):
        if sorted(x >> 4 for x in index if x & 15 == ti) != list(range(sum(r['table'] == ti for r in rs))):
            raise ValueError("This slot's item index was already out of step with its items before any change (table %d) - a known problem with some saves such as Slam Dunk. Nothing was changed; pick another slot." % ti)
    idset = set(ids)
    for r in rs:
        p = r['data'][PARENT]
        if not (isinstance(p, int) and 0 <= p < len(reg) and reg[p] in idset): raise ValueError('Dangling parent')
    return rs


def ident(r):
    return r['table'], r['data'][SPEC] & 0xffffffff, r['data'][CAT] & 0xffffffff


def _blocks(data):
    nc, ns = struct.unpack_from('<II', data, 8)
    return [list(struct.unpack_from('<IIIII', data, 16 + 20 * i)) for i in range(nc + ns)]


UNLOCKS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'weapon-unlocks.json')
_UNLOCKS = None


def load_unlocks():
    global _UNLOCKS
    if _UNLOCKS is None:
        with open(UNLOCKS_PATH, encoding='utf-8') as f: _UNLOCKS = json.load(f)
    return _UNLOCKS


def _named():
    return {int(k, 16) for k in load_unlocks()['named_variants']}


def _top_up_variants(inv, e, reg, used, rs, new_id):
    """For a weapon the character already owns: add the named variants (and their parts) from the
    library graph that this weapon doesn't have yet. If the weapon is on a named variant already it
    keeps it; if it's on its plain look, the newly added variant is selected (unselected ones don't
    show in game). Returns the number of variants added."""
    spec = int(e['spec'], 16)
    roots = [r for r in rs if r['table'] == 3 and r['data'][SPEC] & 0xffffffff == spec]
    if len(roots) != 1: return 0
    root_id = roots[0]['data'][ID]
    have = {r['data'][SPEC] & 0xffffffff for r in rs if r['table'] == 1 and reg[r['data'][PARENT]] == root_id}
    named = _named()
    lib_rows = e['rows']
    kids = {}
    for i, r in enumerate(lib_rows):
        if isinstance(r['parent'], int): kids.setdefault(r['parent'], []).append(i)
    added, last_top = 0, None
    for top in kids.get(0, []):
        tspec = lib_rows[top]['data'][SPEC] & 0xffffffff
        if tspec not in named or tspec in have: continue
        sub, i = [top], 0
        while i < len(sub): sub.extend(kids.get(sub[i], [])); i += 1
        ids = {j: new_id() for j in sub}
        for j in sub:
            r = lib_rows[j]; t = TABLES[r['table'] - 1]
            pid = root_id if j == top else ids[r['parent']]
            if pid not in reg: reg.append(pid)
            row = dict(r['data']); row[ID] = ids[j]; row[PARENT] = reg.index(pid)
            if j == top: row['$0x63b44f39'] = False
            if set(row) != set(inv[t]): raise ValueError('Library row columns do not match')
            position = len(arr(inv[t][ID]))
            for k in inv[t]: arr(inv[t][k]).append(row[k])
            arr(inv[INDEX]).append((position << 4) | r['table'])
        have.add(tspec); added += 1
        if lib_rows[top]['table'] == 1: last_top = ids[top]
    # If the weapon is still on its plain (unnamed) look, switch it to the variant just added,
    # the way SaveRift does: an unselected named variant doesn't show up in game.
    if added and last_top:
        t1 = TABLES[0]
        col_id, col_par, col_spec, col_sel = (arr(inv[t1][k]) for k in (ID, PARENT, SPEC, '$0x63b44f39'))
        tops = [i for i in range(len(col_id)) if reg[col_par[i]] == root_id]
        cur = [i for i in tops if col_sel[i]]
        if not any((col_spec[i] & 0xffffffff) in named for i in cur):
            new = [i for i in tops if col_id[i] == last_top]
            if len(new) == 1:
                for i in cur: col_sel[i] = False
                col_sel[new[0]] = True
    return added


ROSTER = '$0x62edb0ef'
UNLOCK_ROOT, UNLOCK_CATS, UNLOCK_CAT, UNLOCK_IDS, UNLOCK_FLAGS = '$0xdbf71c51', '$0x1b02caf4', '$0x53786a88', '$0x872289a1', '$0x4b621302'


def sync_unlocks(data: bytes, allowed=None):
    """Mark every weapon and named variant as unlocked in the shared weapon list (category 5) and
    in each character's weapon roster, matching an all-weapons save that works in game.
    Existing entries keep their order and values; missing ones are added. Returns (bytes, report)."""
    u = load_unlocks()
    want = [int(x, 16) for x in u['shared_weapon_unlocks'] if allowed is None or int(x,16) in allowed]
    recs = _blocks(data)
    edits, rep = {}, {'unlocks_added': 0, 'roster_added': [0, 0]}
    for i, (_, _, _, off, size) in enumerate(recs):
        raw = data[off:off + size]
        if b'"' + UNLOCK_ROOT.encode() + b'"' in raw:
            o = json.loads(raw)
            try: cats = o['$0x7a47cb05'][UNLOCK_ROOT][UNLOCK_CATS]
            except (KeyError, TypeError): continue
            if dumps(o) != raw: raise ValueError('Unlock block does not re-serialize identically; not editing')
            cat = [c for c in cats if c.get(UNLOCK_CAT) == 5]
            if len(cat) != 1: raise ValueError('Weapon unlock list not found')
            ids, flags = arr(cat[0][UNLOCK_IDS]), arr(cat[0][UNLOCK_FLAGS])
            if len(ids) != len(flags) or len({x & 0xffffffff for x in ids}) != len(ids): raise ValueError('Weapon unlock list is malformed')
            have = {x & 0xffffffff for x in ids}
            for w in want:
                if w not in have:
                    ids.append(w); flags.append(1); have.add(w); rep['unlocks_added'] += 1
            for k, f in enumerate(flags):
                if (ids[k] & 0xffffffff) in set(want) and not f: flags[k] = 1; rep['unlocks_added'] += 1
            edits[i] = o
        if b'"$0xd3f59a5e"' in raw:
            o = edits.get(i) or json.loads(raw)
            try: invs = o['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']
            except (KeyError, TypeError): continue
            if dumps(json.loads(raw)) != raw: raise ValueError('Inventory block does not re-serialize identically; not editing')
            for ci in (0, 1):
                ros = invs[ci].get(ROSTER)
                if ros is None: continue
                lst = arr(ros)
                cur = {int(x['$data'], 16) if isinstance(x, dict) else x & 0xffffffff for x in lst}
                add = [int(x, 16) for x in u['roster'][str(ci)] if int(x, 16) not in cur and (allowed is None or int(x,16) in allowed)]
                if not add: continue
                sample = lst[0] if lst else {'$data': '0x00000000'}
                allv = sorted(cur | set(add))
                lst[:] = [({'$data': '0x%08x' % v} if isinstance(sample, dict) else v) for v in allv]
                rep['roster_added'][ci] = len(add)
            edits[i] = o
    if not any(rep['roster_added']) and not rep['unlocks_added']: return data, rep
    out = bytearray(data)
    shift = 0
    new_recs = [list(r) for r in recs]
    # rebuild from the end so earlier offsets stay valid while splicing
    for i in sorted(edits, key=lambda k: recs[k][3], reverse=True):
        nb = dumps(edits[i]); off, size = recs[i][3], recs[i][4]
        if nb == data[off:off + size]: continue
        delta = len(nb) - size
        out[off:off + size] = nb
        for j, r in enumerate(new_recs):
            if j == i: r[4] += delta
            elif recs[j][3] > off: r[3] += delta
    for j, r in enumerate(new_recs): struct.pack_into('<IIIII', out, 16 + 20 * j, *r)
    for j, r in enumerate(_blocks(bytes(out))):
        blk = bytes(out[r[3]:r[3] + r[4]]); json.loads(blk)
        if j not in edits and blk != data[recs[j][3]:recs[j][3] + recs[j][4]]: raise ValueError('Unrelated block changed')
    return bytes(out), rep


def _id_columns(inv):
    for t in TABLES:
        tbl = inv.get(t)
        if isinstance(tbl, dict) and ID in tbl:
            try:
                yield t, arr(tbl[ID])
            except ValueError:
                continue


def _all_ids(invs):
    out = set()
    for inv in invs:
        for _, col in _id_columns(inv):
            out.update(v for v in col if isinstance(v, int))
        register=inv.get(REG)
        if register is not None and not (isinstance(register,dict) and register.get('$data') is None):
            out.update(v for v in arr(register) if isinstance(v,int))
    return out


def fix_shared_ids(invs):
    """Older versions gave Jason's added items the same instance IDs as Lucia's. Give every
    editor-made item (ID >= 8.6e18) that clashes with an earlier character its own ID, and
    repoint its children (the parent register). Native IDs are never touched. Returns the count."""
    seen = set()
    for inv in invs[:1]:
        for _, col in _id_columns(inv):
            seen.update(v for v in col if isinstance(v, int))
    pool = _all_ids(invs)
    nxt = [max(max(pool | {8600000000000000000}), 8600000000000000000) + 1]
    fixed = 0
    for inv in invs[1:]:
        remap = {}
        for _, col in _id_columns(inv):
            for k, v in enumerate(col):
                if isinstance(v, int) and v >= 8600000000000000000 and v in seen:
                    if v not in remap:
                        while nxt[0] in pool: nxt[0] += 1
                        remap[v] = nxt[0]; pool.add(nxt[0])
                    col[k] = remap[v]
        if remap:
            reg = arr(inv[REG])
            for k, v in enumerate(reg):
                if v in remap: reg[k] = remap[v]
            fixed += len(remap)
            check(inv)
        for _, col in _id_columns(inv):
            seen.update(v for v in col if isinstance(v, int))
    return fixed


def add_all(data: bytes, library: dict = None, characters=(0, 1)):
    library = library or load_library()
    if data[:4] != b'JSAV': raise ValueError('Not a decoded JSAV save')
    recs = _blocks(data)
    bi = obj = None
    for i, (_, _, _, off, size) in enumerate(recs):
        raw = data[off:off + size]
        if b'"$0xd3f59a5e"' not in raw: continue
        o = json.loads(raw)
        try: o['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']
        except (KeyError, TypeError): continue
        if dumps(o) != raw: raise ValueError('Inventory block does not re-serialize identically; not editing')
        bi, obj = i, o
        break
    if obj is None: raise ValueError('No inventory block found')
    invs = obj['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']
    repaired = fix_shared_ids(invs)
    before_other = copy.deepcopy(invs[2:])
    schema = library['column_schema']
    report = []
    # instance IDs must be unique across BOTH characters: the game drops (or mixes up)
    # Jason's items when they reuse Lucia's IDs. One shared pool for the whole save.
    all_used = _all_ids(invs)
    for ci in characters:
        inv = invs[ci]
        tr = check(inv)
        original = {r['data'][ID]: copy.deepcopy(r['data']) for r in tr}
        for t, s in schema.items():
            have = {k: ({a: b for a, b in v.items() if a != '$data'} if isinstance(v, dict) else 'bare') for k, v in inv[t].items()}
            if have != s: raise ValueError('%s: inventory columns differ from the weapon library; not editing' % NAMES[ci])
        croots = [r for r in tr if r['table'] == 5 and r['data'][SPEC] & 0xffffffff == CHAR_SPEC and r['data'][CAT] & 0xffffffff == ROLE_CHAR[ci]]
        if len(croots) != 1: raise ValueError('%s: character root not found' % NAMES[ci])
        croot = croots[0]['data'][ID]
        reg = arr(inv[REG])
        containers = [r for r in tr if ident(r) == CONTAINER and reg[r['data'][PARENT]] == croot]
        owned = {r['data'][SPEC] & 0xffffffff for r in tr if r['table'] == 3}
        used = all_used

        def new_id():
            return allocate_twist_id(used)
        added, skipped = [], []
        entries = sorted((e for e in library['weapons'].values() if e['character'] == ci), key=lambda e: e['spec'])
        variants = 0
        for e in entries:
            spec = int(e['spec'], 16)
            if spec in owned:
                variants += _top_up_variants(inv, e, reg, used, check(inv), new_id)
                continue
            if e['root_role'] == 'container' and len(containers) != 1:
                skipped.append((e['label'] or e['spec']) + ' (no weapon container)'); continue
            new_ids = [new_id() for _ in e['rows']]
            for i, r in enumerate(e['rows']):
                t = TABLES[r['table'] - 1]
                p = r['parent']
                pid = croot if p == 'character' else containers[0]['data'][ID] if p == 'container' else new_ids[p]
                if pid not in reg: reg.append(pid)
                row = dict(r['data']); row[ID] = new_ids[i]; row[PARENT] = reg.index(pid)
                if set(row) != set(inv[t]): raise ValueError('Library row columns do not match')
                position = len(arr(inv[t][ID]))
                for k in inv[t]: arr(inv[t][k]).append(row[k])
                arr(inv[INDEX]).append((position << 4) | r['table'])
            owned.add(spec)
            added.append(e['label'] or e['spec'])
        # New rows were appended to the end of the Items index. The game reads it as a preorder walk of the
        # record tree (parents before their whole subtree); re-lay it so added guns (and money) still load.
        if added or variants:
            from clothing import _walk
            _walk(inv, repair=True)
        final = check(inv)
        fl = {r['data'][ID]: r['data'] for r in final}
        for k, v in original.items():
            got = fl.get(k)
            # the only change allowed to an existing row is which variant is selected
            if got is None or {a: b for a, b in got.items() if a != '$0x63b44f39'} != {a: b for a, b in v.items() if a != '$0x63b44f39'}:
                raise ValueError('An existing inventory row changed; not saving')
        report.append({'character': NAMES[ci], 'added': added, 'variants': variants, 'skipped': skipped, 'rows_before': len(tr), 'rows_after': len(final), 'repaired_ids': repaired if ci == 1 else 0})
    if invs[2:] != before_other: raise ValueError('Another inventory changed; not saving')
    nb = dumps(obj)
    off, size = recs[bi][3], recs[bi][4]
    delta = len(nb) - size
    out = bytearray(data[:off] + nb + data[off + size:])
    for j, r in enumerate(recs):
        a, b, c, o, s = r
        if j == bi: s += delta
        elif o > off: o += delta
        struct.pack_into('<IIIII', out, 16 + 20 * j, a, b, c, o, s)
    for j, r in enumerate(_blocks(bytes(out))):
        blk = bytes(out[r[3]:r[3] + r[4]])
        json.loads(blk)
        if j != bi and blk != data[recs[j][3]:recs[j][3] + recs[j][4]]: raise ValueError('Unrelated block changed')
    return bytes(out), report
