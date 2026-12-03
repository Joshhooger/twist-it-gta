"""Add or raise statistics rows by hash, as text edits that leave every other byte of the block alone.

stats_named.set_value changes one existing row. Completing a checklist line also needs rows the save
does not have yet (a hoop it never found, a race it never entered). A row is (stat, item, scope)
indices into the save's three hash tables plus a value, in one of nine typed tables. New hashes are
appended to the hash tables and new rows to the end of their typed table; the game keeps none of
these lists sorted (checked on every slot of the test package).
"""
import json, struct, math
import stats_named as S


def _span(raw, start, open_b, close_b):
    depth = 0; instr = False; esc = False
    for j in range(start, len(raw)):
        c = raw[j:j + 1]
        if instr:
            if esc: esc = False
            elif c == b'\\': esc = True
            elif c == b'"': instr = False
            continue
        if c == b'"': instr = True
        elif c == open_b: depth += 1
        elif c == close_b:
            depth -= 1
            if depth == 0: return j + 1
    raise ValueError('Statistics block did not parse cleanly; nothing changed')


def _array(raw, lo, hi, key):
    """(start, end) of the JSON array value of `key` inside raw[lo:hi]."""
    pos = raw.index(('"%s"' % key).encode(), lo)
    if pos >= hi: raise ValueError('Statistics column missing; nothing changed')
    start = raw.index(b'[', pos)
    return start, _span(raw, start, b'[', b']')


def _table_span(raw, key):
    pos = raw.index(('"%s"' % key).encode())
    start = raw.index(b'{', pos)
    return start, _span(raw, start, b'{', b'}')


def _token(kind, value):
    if kind == 'yes / no': return json.dumps(bool(value)).encode()
    if kind == 'decimal': return repr(float(value)).encode()
    return str(int(value)).encode()


def rows(data):
    """{(table, stat hash, item hash, scope hash): (row index, value)}"""
    _, _, obj = S._stats_block(data)
    b = obj[S.ROOT][S.STATS]
    names = {k: [x & 0xffffffff for x in S._arr(b[v])] for k, v in S.NAME_TABLES.items()}
    out = {}
    for t in S.TYPED:
        if t not in b: continue
        a, k, s, v = (S._arr(b[t][c]) for c in S.COLS)
        for i in range(len(a)):
            out[(t, names['stat'][a[i]], names['item'][k[i]], names['scope'][s[i]])] = (i, v[i])
    return out


def _valid(kind, lo, hi, value):
    if kind == 'yes / no': return isinstance(value, bool)
    if kind == 'decimal': return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)
    return isinstance(value, int) and not isinstance(value, bool) and lo <= value <= hi


def upsert(data, changes, raise_only=True):
    """changes: [(table, stat hash, item hash, scope hash, value)].
    raise_only: an existing row is changed only when the new value is higher (true beats false), so
    progress already in the save is never lowered. Returns (bytes, {'set': n, 'added': n})."""
    i, recs, obj = S._stats_block(data)
    raw = bytes(data[recs[i][3]:recs[i][3] + recs[i][4]])
    b = obj[S.ROOT][S.STATS]
    names = {k: [x & 0xffffffff for x in S._arr(b[v])] for k, v in S.NAME_TABLES.items()}
    index = {k: {h: n for n, h in enumerate(v)} for k, v in names.items()}
    have = rows(data)
    new_names = {k: [] for k in names}
    sets = {}; adds = {}
    for t, sh, ih, ch, value in changes:
        if t not in S.TYPED: raise ValueError('Unknown statistics table')
        kind, lo, hi = S.TYPED[t]
        if not _valid(kind, lo, hi, value): raise ValueError('Value does not fit its statistics table')
        key = (t, sh & 0xffffffff, ih & 0xffffffff, ch & 0xffffffff)
        if key in have:
            row, old = have[key]
            if raise_only and not (value > old): continue
            if value == old: continue
            sets.setdefault(t, {})[row] = value; have[key] = (row, value)
            continue
        idx = []
        for part, h in zip(('stat', 'item', 'scope'), key[1:]):
            if h not in index[part]:
                index[part][h] = len(names[part]) + len(new_names[part]); new_names[part].append(h)
            idx.append(index[part][h])
        adds.setdefault(t, []).append((idx, value)); have[key] = (-1, value)
    if not sets and not adds and not any(new_names.values()):
        return data, {'set': 0, 'added': 0}
    # Apply edits from the end of the block backwards so earlier offsets stay valid.
    edits = []
    for part, hashes in new_names.items():
        if not hashes: continue
        lo, hi = 0, len(raw)
        s0, e0 = _array(raw, lo, hi, S.NAME_TABLES[part])
        body = raw[s0 + 1:e0 - 1]
        tokens = (body + b',' if body.strip() else b'') + b','.join(str(h).encode() for h in hashes)
        edits.append((s0, e0, b'[' + tokens + b']'))
    for t in set(sets) | set(adds):
        kind = S.TYPED[t][0]
        lo, hi = _table_span(raw, t)
        for ci, col in enumerate(S.COLS):
            s0, e0 = _array(raw, lo, hi, col)
            body = raw[s0 + 1:e0 - 1]
            parts = body.split(b',') if body.strip() else []
            if ci == 3:
                for row, value in sets.get(t, {}).items():
                    old = json.loads(parts[row])
                    parts[row] = _token(kind, value)
            for idx, value in adds.get(t, []):
                parts.append(_token(kind, value) if ci == 3 else str(idx[ci]).encode())
            edits.append((s0, e0, b'[' + b','.join(parts) + b']'))
    edits.sort(key=lambda e: e[0], reverse=True)
    new = raw
    for s0, e0, rep in edits: new = new[:s0] + rep + new[e0:]
    json.loads(new)
    out = bytearray(data); delta = len(new) - recs[i][4]
    out[recs[i][3]:recs[i][3] + recs[i][4]] = new; base = recs[i][3]; recs[i][4] = len(new)
    for j, r in enumerate(recs):
        if j != i and r[3] > base: r[3] += delta
    for j, r in enumerate(recs): struct.pack_into('<IIIII', out, 16 + 20 * j, *r)
    out = bytes(out)
    check = rows(out)
    for t, sh, ih, ch, value in changes:
        got = check[(t, sh & 0xffffffff, ih & 0xffffffff, ch & 0xffffffff)][1]
        if (got < value) if raise_only else (got != value): raise ValueError('Statistics failed read-back; nothing changed')
    return out, {'set': sum(len(v) for v in sets.values()), 'added': sum(len(v) for v in adds.values())}
