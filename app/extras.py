"""Time of day, and the special ability meter.

TIME OF DAY lives in three places the game keeps equal, so all three are written together:
  * SimpleVariables, block 0x765fb4e3: hour $0xc8893d05, minute $0xfb8c5018, second $0xae65d6cb,
    beside the date (day $0xdbcb068b, month $0xbb64a995, year $0x9ebbbabf).
  * Persistence, block 0x5399d3f4: the same six fields again.
  * ScriptInitialSpawn, block 0xec2a7ce9, at $0x24d043f2 / $0xec2a7ce9 / $0x45a134ec / $0xdee94c27:
    LastTimeOfDay $0x98775f68, the same moment as seconds since 1970.
  The MONTH FIELD IS 0-BASED. Verified on the tester slot 4 (2026-11-27): the clock read 12:18:07 on
  day 7, month 8, year 2019 and LastTimeOfDay read 1567858687, which is exactly
  timegm(2019, 8+1, 7, 12, 18, 7). Reading the month as written gives 1565180287 and is wrong.
  Only the time is changed here. Moving the date would leave the game's own timers - cooldowns,
  expiries - sitting in the wrong place.

THE SPECIAL ABILITY METER is slot 24 of the 37-int attribute array $0x749dbb9e, in PlayerCharacter
block 0x22a87829 under attributeSet $0xdad204f6: one entry per character, identified by its Name
$0xacec22be, which holds the JOAAT of 'lucia' or 'jason' as a hex string ("0x2fe5af54" is Lucia,
"0x257e5bac" is Jason). Raise only, to 100: game saves hold 50 or 100 there.
Slot 24 is NOT one of the skill slots and is written on its own.

Every edit is spliced into the block as text, so no other byte is touched and nothing is reformatted.
"""
import calendar, json, re, struct

SV, PERSIST, SPAWN, CHARS = 0x765fb4e3, 0x5399d3f4, 0xec2a7ce9, 0x22a87829
ROOT, SCRIPT = '$0x7a47cb05', '$0x24d043f2'
K_HOUR, K_MIN, K_SEC = '$0xc8893d05', '$0xfb8c5018', '$0xae65d6cb'
K_DAY, K_MONTH, K_YEAR = '$0xdbcb068b', '$0xbb64a995', '$0x9ebbbabf'
SPAWN_DATA, LAST_TIME = '$0xdee94c27', '$0x98775f68'
SETS, K_NAME, K_ATTRS, K_PROFILE = '$0xdad204f6', '$0xacec22be', '$0x749dbb9e', '$0x177caa16'
N_ATTRS, METER_SLOT, METER_FULL = 37, 24, 100
WHO = {'0x2fe5af54': 'Lucia', '0x257e5bac': 'Jason'}


class ExtrasError(ValueError):
    pass


def _recs(data):
    n = struct.unpack_from('<I', data, 8)[0] + struct.unpack_from('<I', data, 12)[0]
    return [list(struct.unpack_from('<IIIII', data, 16 + 20 * i)) for i in range(n)]


def _block(data, code, what):
    for i, r in enumerate(_recs(data)):
        if r[0] == code:
            return i, data[r[3]:r[3] + r[4]]
    raise ExtrasError('This save has no %s section' % what)


def _set_block(data, code, new):
    """Replace one block's bytes and move every later block's offset."""
    json.loads(new)
    recs = _recs(data)
    i = next(i for i, r in enumerate(recs) if r[0] == code)
    out = bytearray(data)
    delta = len(new) - recs[i][4]
    out[recs[i][3]:recs[i][3] + recs[i][4]] = new
    recs[i][4] = len(new)
    base = recs[i][3]
    for r in recs:
        if r[3] > base:
            r[3] += delta
    for j, r in enumerate(recs):
        struct.pack_into('<IIIII', out, 16 + 20 * j, *r)
    for r in recs:
        json.loads(bytes(out[r[3]:r[3] + r[4]]))
    return bytes(out)


def _int_field(raw, key, start=0):
    m = re.search((r'"\%s":(-?(?:0|[1-9][0-9]*))' % key).encode(), raw[start:])
    if not m:
        raise ExtrasError('Field %s is missing; nothing was changed' % key)
    return (start + m.start(1), start + m.end(1)), int(m.group(1))


def _clock(raw):
    return {k: _int_field(raw, key)[1] for k, key in
            (('hour', K_HOUR), ('minute', K_MIN), ('second', K_SEC),
             ('day', K_DAY), ('month', K_MONTH), ('year', K_YEAR))}


def _epoch(c, hour, minute, second):
    return calendar.timegm((c['year'], c['month'] + 1, c['day'], hour, minute, second))


def _sets(raw):
    """[(name hash string, (span, value) of slot 24, the 37 ints)] in the order written."""
    out = []
    for m in re.finditer((r'"\%s":\{"\$data":"(0x[0-9a-f]{8})"\}' % K_NAME).encode(), raw):
        key = m.group(1).decode()
        a = re.search((r'"\%s":\{"\$content":"int_array","\$data":\[([0-9,\-]+)\]\}' % K_ATTRS).encode(),
                      raw[m.end():])
        if not a:
            raise ExtrasError('A character has no attribute array; nothing was changed')
        body_at = m.end() + a.start(1)
        vals = [int(x) for x in a.group(1).split(b',')]
        if len(vals) != N_ATTRS:
            raise ExtrasError('The attribute array is not %d values long; nothing was changed' % N_ATTRS)
        pos = body_at
        for i, v in enumerate(vals):
            tok = str(v).encode()
            if i == METER_SLOT:
                out.append((key, (pos, pos + len(tok)), vals))
                break
            pos += len(tok) + 1
    return out


def read(data):
    """Current time of day, and each character's special meter."""
    _, sv = _block(data, SV, 'clock')
    c = _clock(sv)
    _, sp = _block(data, SPAWN, 'spawn')
    _, last = _int_field(sp, LAST_TIME)
    _, ch = _block(data, CHARS, 'character')
    chars = []
    for key, _span, vals in _sets(ch):
        chars.append({'key': key, 'name': WHO.get(key, 'Unknown ' + key),
                      'meter': vals[METER_SLOT], 'full': vals[METER_SLOT] >= METER_FULL})
    return {'time': {'hour': c['hour'], 'minute': c['minute'], 'second': c['second'],
                     'day': c['day'], 'month': c['month'] + 1, 'year': c['year'],
                     'epoch': last, 'epoch_agrees': last == _epoch(c, c['hour'], c['minute'], c['second'])},
            'characters': chars, 'meter_full': METER_FULL}


def set_time(data, hour, minute, second=0):
    """Set the in-game clock in all three places. The date is left alone."""
    for v, lo, hi, what in ((hour, 0, 23, 'Hour'), (minute, 0, 59, 'Minute'), (second, 0, 59, 'Second')):
        if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
            raise ExtrasError('%s must be %d to %d' % (what, lo, hi))
    out = data
    for code, what in ((SV, 'clock'), (PERSIST, 'persistence')):
        _, raw = _block(out, code, what)
        new = raw
        for key, v in ((K_HOUR, hour), (K_MIN, minute), (K_SEC, second)):
            (s, e), _ = _int_field(new, key)
            new = new[:s] + str(v).encode() + new[e:]
        out = _set_block(out, code, new)
    _, sv = _block(out, SV, 'clock')
    want = _epoch(_clock(sv), hour, minute, second)
    _, sp = _block(out, SPAWN, 'spawn')
    (s, e), _ = _int_field(sp, LAST_TIME)
    out = _set_block(out, SPAWN, sp[:s] + str(want).encode() + sp[e:])
    after = read(out)
    t = after['time']
    if (t['hour'], t['minute'], t['second']) != (hour, minute, second) or not t['epoch_agrees']:
        raise ExtrasError('The clock did not read back correctly; nothing was written')
    return out, {'time': '%02d:%02d:%02d' % (hour, minute, second), 'epoch': want}


def set_meter(data, who=None):
    """Fill the special ability meter to 100. Raise only; `who` is a name hash key, or all."""
    if who is not None and who not in WHO:
        raise ExtrasError('Choose Lucia or Jason')
    _, raw = _block(data, CHARS, 'character')
    sets = [s for s in _sets(raw) if s[0] in WHO]
    done = []
    new = raw
    for key, (s, e), vals in sorted(sets, key=lambda x: x[1][0], reverse=True):
        if who and key != who:
            continue
        if vals[METER_SLOT] >= METER_FULL:
            continue
        new = new[:s] + str(METER_FULL).encode() + new[e:]
        done.append({'name': WHO.get(key, key), 'from': vals[METER_SLOT], 'to': METER_FULL})
    if not done:
        raise ExtrasError('The special meter is already full')
    out = _set_block(data, CHARS, new)
    for ch in read(out)['characters']:
        if (not who or ch['key'] == who) and not ch['full']:
            raise ExtrasError('The special meter did not read back correctly; nothing was written')
    return out, list(reversed(done))
