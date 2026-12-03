"""Strength, cardio and focus levels for Lucia and Jason.

THE GAME KEEPS EACH LEVEL TWICE and trusts the ScriptCharacterPhysique copy: a level changed only
in the stats block reverts when the save loads. Both copies are therefore written together.

Every field, ceiling and invariant below was confirmed against our own saves before this module was
written, and the module refuses to write anything it cannot verify first. Provenance of the research
that pointed at this section is in HANDOFF.md under 2026-11-27, kept there for debugging rather than
repeated in the shipped source.

  ScriptCharacterPhysique, block 0x46f14889, at $0x24d043f2 / $0x46f14889 / $0x45a134ec: one record
  per character ($0x149f1b42 Lucia, $0x6e3c5198 Jason), each holding three level/points int pairs.
  Stats block 0x0635cbd9: currentlevel (stat 700386798) for items Muscle / Cardio / Focus, per
  character scope. For cardio and focus numlevelups is kept in step so that
  currentlevel = numlevelups - numleveldowns stays true, as it is in every game-written save.
  Strength is set directly by the story in places and that rule does not hold for it, so its
  counters are left alone.

Levels count from 0 and the game shows level+1: five strength levels, four each of cardio and focus,
so the ceilings are 4, 3 and 3. When a level changes its points go to 0 — the start of the level, as
after a level-up in game — because points earned toward a different level can move it straight back.

Confirmed against the tester slot 4 (2026-11-27): both copies agreed on all six values before any edit.
EXPERIMENTAL. Nothing is written unless every field is where this module expects it, and the result
is read back and refused if both copies do not hold the chosen level.
"""
import importlib.util, json, os, re, struct

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STATSN = _load('stats_named')

SEC_CODE = 0x46f14889
PATH = ('$0x24d043f2', '$0x46f14889', '$0x45a134ec')
RECORD = {'lucia': '$0x149f1b42', 'jason': '$0x6e3c5198'}
LEVEL = {'muscle': '$0x2c4379f2', 'cardio': '$0x381bd0ae', 'focus': '$0xd3de8c6b'}
POINTS = {'muscle': '$0x6d5fdcac', 'cardio': '$0xbbacaf36', 'focus': '$0x168792d9'}
LEVEL_MAX = {'muscle': 4, 'cardio': 3, 'focus': 3}
LABEL = {'muscle': 'Strength', 'cardio': 'Cardio', 'focus': 'Focus'}
ATTRS = ('muscle', 'cardio', 'focus')
KEEP_COUNTS = ('cardio', 'focus')
WHO = {'lucia': 'Lucia', 'jason': 'Jason'}
ITEM = {'muscle': 'Muscle', 'cardio': 'Cardio', 'focus': 'Focus'}
H_CURRENT, H_UPS, H_DOWNS = 700386798, 1780548078, 3160145513


class LevelsError(ValueError):
    pass


def _blocks(data):
    n = struct.unpack_from('<I', data, 8)[0] + struct.unpack_from('<I', data, 12)[0]
    return [list(struct.unpack_from('<IIIII', data, 16 + 20 * i)) for i in range(n)]


def _section(data):
    recs = _blocks(data)
    for i, r in enumerate(recs):
        if r[0] == SEC_CODE:
            return i, recs, data[r[3]:r[3] + r[4]]
    raise LevelsError('This save has no character physique section; levels cannot be set')


def _record_span(raw, who):
    """Byte span of one character's physique record inside the section."""
    try:
        obj = json.loads(raw)
        for k in PATH:
            obj = obj[k]
        obj[RECORD[who]]
    except Exception:
        raise LevelsError('The physique section is not laid out as expected; nothing was changed')
    key = ('"%s":{' % RECORD[who]).encode()
    start = raw.index(key) + len(key) - 1
    depth, end = 0, None
    for j in range(start, len(raw)):
        c = raw[j:j + 1]
        if c == b'{':
            depth += 1
        elif c == b'}':
            depth -= 1
            if depth == 0:
                end = j + 1
                break
    if end is None:
        raise LevelsError('The physique record did not parse cleanly; nothing was changed')
    return start, end


def _field(raw, span, key):
    """((start, end) of the integer token, value) for one key inside a record span."""
    m = re.search((r'"\%s":(-?(?:0|[1-9][0-9]*))' % key).encode(), raw[span[0]:span[1]])
    if not m:
        raise LevelsError('Field %s is missing from the physique record; nothing was changed' % key)
    return (span[0] + m.start(1), span[0] + m.end(1)), int(m.group(1))


def _stat(rows, hash_, attr, who):
    for r in rows:
        if r['stat_hash'] == hash_ and (r['item'] or '') == ITEM[attr] and r['who'] == WHO[who]:
            return r
    return None


def read(data):
    """Both copies of every level, for both characters."""
    _, _, raw = _section(data)
    rows = STATSN.read(data)
    out = []
    for who in ('lucia', 'jason'):
        span = _record_span(raw, who)
        levels = {}
        for a in ATTRS:
            _, lvl = _field(raw, span, LEVEL[a])
            _, pts = _field(raw, span, POINTS[a])
            s = _stat(rows, H_CURRENT, a, who)
            levels[a] = {'label': LABEL[a], 'level': lvl, 'shown': lvl + 1, 'points': pts,
                         'stat': None if s is None else s['value'], 'max': LEVEL_MAX[a],
                         'agree': s is not None and s['value'] == lvl}
        out.append({'key': who, 'name': WHO[who], 'levels': levels})
    return {'characters': out, 'max': LEVEL_MAX, 'risk': 'experimental'}


def set_levels(data, choice):
    """choice: {'jason': {'muscle': 2}, ...}. Writes both copies. Returns (new bytes, report)."""
    if not isinstance(choice, dict) or not choice or set(choice) - set(RECORD):
        raise LevelsError('Choose a level for Lucia or Jason')
    want = {}
    for who, c in choice.items():
        if not isinstance(c, dict) or not c or set(c) - set(ATTRS):
            raise LevelsError('Choose strength, cardio or focus')
        for a, v in c.items():
            if isinstance(v, bool) or not isinstance(v, int) or not 0 <= v <= LEVEL_MAX[a]:
                raise LevelsError('%s runs from 1 to %d in game' % (LABEL[a], LEVEL_MAX[a] + 1))
            want.setdefault(who, {})[a] = v

    out = data
    report = []
    # the stats copy first, one value at a time through the tested stats writer
    for who, c in want.items():
        for a, v in c.items():
            rows = STATSN.read(out)
            cur = _stat(rows, H_CURRENT, a, who)
            if cur is None:
                raise LevelsError('This save has no %s level statistic; nothing was changed' % LABEL[a])
            if cur['value'] != v:
                out = STATSN.set_value(out, cur['table'], cur['index'], v, expected=cur['value'])
            if a in KEEP_COUNTS:
                rows = STATSN.read(out)
                ups, downs = _stat(rows, H_UPS, a, who), _stat(rows, H_DOWNS, a, who)
                if ups is not None and downs is not None and ups['value'] - downs['value'] != v:
                    out = STATSN.set_value(out, ups['table'], ups['index'], v + downs['value'],
                                           expected=ups['value'])

    # then the copy the game actually trusts
    i, recs, raw = _section(out)
    edits = []
    for who, c in want.items():
        span = _record_span(raw, who)
        for a, v in c.items():
            lspan, now = _field(raw, span, LEVEL[a])
            pspan, pts = _field(raw, span, POINTS[a])
            report.append({'who': WHO[who], 'what': LABEL[a], 'from': now + 1, 'to': v + 1})
            if now != v:
                edits.append((lspan, v))
                if pts:
                    edits.append((pspan, 0))
    new = raw
    for (s, e), v in sorted(edits, key=lambda x: x[0][0], reverse=True):
        new = new[:s] + str(v).encode() + new[e:]
    json.loads(new)

    buf = bytearray(out)
    delta = len(new) - recs[i][4]
    buf[recs[i][3]:recs[i][3] + recs[i][4]] = new
    recs[i][4] = len(new)
    base = recs[i][3]
    for r in recs:
        if r[3] > base:
            r[3] += delta
    for j, r in enumerate(recs):
        struct.pack_into('<IIIII', buf, 16 + 20 * j, *r)
    for r in recs:
        json.loads(bytes(buf[r[3]:r[3] + r[4]]))
    out = bytes(buf)

    after = read(out)
    for ch in after['characters']:
        for a, v in want.get(ch['key'], {}).items():
            got = ch['levels'][a]
            if got['level'] != v or got['stat'] != v:
                raise LevelsError('The %s level did not read back correctly; nothing was written'
                                  % LABEL[a])
    return out, report


# --- body shape -------------------------------------------------------------
# One integer in the same physique record. Confirmed against the in-game stats screen on both
# characters (2026-11-28): the value sets Body Shape and Muscle together, and Body Fat reads Low
# at every one of them, so fat is not held here.
SHAPE = '$0x98a91935'
SHAPES = ((0, 'Lean', 'Low'), (8, 'Ripped', 'High'), (12, 'Shredded', 'Max'))
SHAPE_BY_VALUE = {v: (shape, muscle) for v, shape, muscle in SHAPES}


def read_shape(data):
    """Body shape for both characters, and the choices available."""
    _, _, raw = _section(data)
    out = []
    for who in ('lucia', 'jason'):
        span = _record_span(raw, who)
        _, v = _field(raw, span, SHAPE)
        shape, muscle = SHAPE_BY_VALUE.get(v, ('Unknown', 'Unknown'))
        out.append({'key': who, 'name': WHO[who], 'value': v, 'shape': shape, 'muscle': muscle,
                    'known': v in SHAPE_BY_VALUE})
    return {'characters': out,
            'choices': [{'value': v, 'shape': s, 'muscle': m} for v, s, m in SHAPES],
            'risk': 'experimental'}


def set_shape(data, choice):
    """choice: {'lucia': 12, 'jason': 0}. Returns (new bytes, report)."""
    if not isinstance(choice, dict) or not choice or set(choice) - set(RECORD):
        raise LevelsError('Choose a body shape for Lucia or Jason')
    want = {}
    for who, v in choice.items():
        if isinstance(v, bool) or not isinstance(v, int) or v not in SHAPE_BY_VALUE:
            raise LevelsError('Body shape must be Lean, Ripped or Shredded')
        want[who] = v

    i, recs, raw = _section(data)
    edits, report = [], []
    for who, v in want.items():
        span = _record_span(raw, who)
        sspan, now = _field(raw, span, SHAPE)
        if now == v:
            continue
        report.append({'who': WHO[who], 'from': SHAPE_BY_VALUE.get(now, ('Unknown',))[0],
                       'to': SHAPE_BY_VALUE[v][0]})
        edits.append((sspan, v))
    if not edits:
        raise LevelsError('That body shape is already set')

    new = raw
    for (s, e), v in sorted(edits, key=lambda x: x[0][0], reverse=True):
        new = new[:s] + str(v).encode() + new[e:]
    json.loads(new)

    buf = bytearray(data)
    delta = len(new) - recs[i][4]
    buf[recs[i][3]:recs[i][3] + recs[i][4]] = new
    recs[i][4] = len(new)
    base = recs[i][3]
    for r in recs:
        if r[3] > base:
            r[3] += delta
    for j, r in enumerate(recs):
        struct.pack_into('<IIIII', buf, 16 + 20 * j, *r)
    for r in recs:
        json.loads(bytes(buf[r[3]:r[3] + r[4]]))
    out = bytes(buf)

    after = {c['key']: c['value'] for c in read_shape(out)['characters']}
    for who, v in want.items():
        if after.get(who) != v:
            raise LevelsError('The body shape did not read back correctly; nothing was written')
    return out, report
