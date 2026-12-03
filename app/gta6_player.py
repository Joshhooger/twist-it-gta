"""Player stats for a decoded GTA VI JSAV save (SARCxxxx or memory.dat): health, armour, skills,
special meters, relationship and criminal profile.

Exact text edits that keep the game's own number format (6-decimal floats), then the
block table (offset/size per block) is repaired and every block must still parse.
Criminal profile ($0x177caa16, one per character under PlayerCharacter) is set to +4 only when asked.
Only these fields are touched:
  PlayerPed ($0xe528fe31) -> fHealth ($0x0834e1d0)            set to HEALTH_TARGET (experimental)
  ArmourParts ($0x5e8a4ee1) entries with fMaxArmour > 0       fArmour = fMaxArmour
  relationship ($0xab1347a3)                                    set to 100
  attributes ($0x749dbb9e) per character: the 10 secondary skills (positions 9,10,13,14,15,17,19,20,23,35)
    raised to 99 and the special meters (24-27) to 100. Mapped 2026-11-24 from a before/after pair:
    skill 4 = 14, skill 6 = 17, skill 9 = 23, special ability meter = 24. Core attributes (0-3, 30-33) untouched.
  If a character wears no armour at all, armour piece #2 gets fArmour = fMaxArmour = 150.
"""
import json, re, struct

HEALTH_TARGET = 240.0          # the top tier: "up to 240 fortified"
RELATIONSHIP_MAX = 100
SKILL_POSITIONS = (9, 10, 13, 14, 15, 19, 20, 35)   # 17 and 23 REMOVED 2026-11-27: they rise and
# fall between game saves like running meters, and writing 99 into them is the likely reason our
# skills edit did not hold in game. Slots 0-3 and 30-33 are core values and are left alone too.
METER_POSITIONS = (24, 25, 26, 27)
ARMOUR_VEST = 150.0
RE_ATTR = re.compile(r'("\$0x749dbb9e":\{"\$content":"int_array","\$data":\[)([0-9,]*)(\])')

K_PLAYERPED = '"$0xe528fe31":{'
RE_HEALTH = re.compile(r'("\$0x0834e1d0":)(-?\d+(?:\.\d+)?)')
RE_ARMOUR = re.compile(r'\{"\$0x45b925e3":(-?\d+\.\d+),"\$0x9f8e2fa0":(-?\d+\.\d+),')
RE_CRIMINAL = re.compile(r'("\$0x177caa16":)(-?\d+\.\d+)')
# Positive, not negative. -25 and -27 both read as "Hardened" in game; +4 moved Lucia to
# "Professional", the best tier (confirmed in game 2026-11-25). The old -25 pushed the wrong way.
CRIMINAL_PRO = 4.0
RE_REL = re.compile(r'("\$0xab1347a3":)(\d+)(?=[,}])')


def _f(x):
    return '%.6f' % x


def _blocks(data):
    n_code, n_script = struct.unpack_from('<II', data, 8)
    return [list(struct.unpack_from('<IIIII', data, 16 + 20 * i)) for i in range(n_code + n_script)]


def fill(data: bytes, health=True, armour=True, relationship=True, skills=True, criminal=False, relationship_value=100, criminal_value=4):
    """Return (new_bytes, report). Raises ValueError if the save doesn't look as expected."""
    for value in (relationship_value, criminal_value):
        if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 100:
            raise ValueError('Choose a whole number from 0 to 100')
    if data[:4] != b'JSAV':
        raise ValueError('Not a decoded JSAV save')
    recs = _blocks(data)
    texts, report = {}, {'health': None, 'armour': [], 'relationship': None, 'skills': [], 'criminal': []}
    for i, (_, _, _, off, size) in enumerate(recs):
        raw = data[off:off + size]
        t = raw.decode('utf-8')
        new = t
        if health and K_PLAYERPED in new:
            start = new.index(K_PLAYERPED)
            m = RE_HEALTH.search(new, start)
            if not m or m.start() - start > 600:
                raise ValueError('PlayerPed has no health field where expected')
            before = float(m.group(2)); after = max(before, HEALTH_TARGET)   # never lowers health
            report['health'] = {'before': before, 'after': after}
            if after != before:
                new = new[:m.start(2)] + _f(after) + new[m.end(2):]
        if armour and '"$0x5e8a4ee1":[' in new:
            def arm(m):
                cur, mx = float(m.group(1)), float(m.group(2))
                if mx > 0 and cur != mx:
                    report['armour'].append({'before': cur, 'after': mx})
                    return '{"$0x45b925e3":%s,"$0x9f8e2fa0":%s,' % (_f(mx), m.group(2))
                return m.group(0)
            new = RE_ARMOUR.sub(arm, new)
            # nobody-wearing-armour case: equip piece #2 at 150/150
            pos = 0
            while True:
                a = new.find('"$0x5e8a4ee1":[', pos)
                if a < 0: break
                end = new.find(']', a)
                ents = list(RE_ARMOUR.finditer(new, a, end))
                pos = a + 1
                if len(ents) >= 2 and all(float(m.group(2)) == 0 for m in ents):
                    m = ents[1]
                    report['armour'].append({'before': float(m.group(1)), 'after': ARMOUR_VEST, 'equipped': True})
                    new = new[:m.start()] + '{"$0x45b925e3":%s,"$0x9f8e2fa0":%s,' % (_f(ARMOUR_VEST), _f(ARMOUR_VEST)) + new[m.end():]
        if skills and '"$0x749dbb9e"' in new and '"$0xdad204f6"' in new:
            def att(m):
                v = [int(x) for x in m.group(2).split(',')]
                if len(v) != 37: raise ValueError('Attributes list has %d entries, expected 37; not editing' % len(v))
                before = list(v)
                for i in SKILL_POSITIONS: v[i] = max(v[i], 99)
                for i in METER_POSITIONS: v[i] = max(v[i], 100)
                report['skills'].append({'changed': sum(1 for a, b in zip(before, v) if a != b)})
                return m.group(1) + ','.join(map(str, v)) + m.group(3)
            new = RE_ATTR.sub(att, new)
        if criminal and '"$0xdad204f6"' in new and '"$0x177caa16":' in new:
            def crim(m):
                report['criminal'].append({'before': float(m.group(2)), 'after': criminal_value})
                return m.group(1) + _f(criminal_value)
            new = RE_CRIMINAL.sub(crim, new)
        if relationship and '"$0xab1347a3":' in new and '"$0x749dbb9e"' in new:
            m = RE_REL.search(new)
            if m:
                report['relationship'] = {'before': int(m.group(2)), 'after': relationship_value}
                new = new[:m.start(2)] + str(relationship_value) + new[m.end(2):]
        if new != t:
            json.loads(new)
            texts[i] = new.encode('utf-8')
    if health and report['health'] is None:
        raise ValueError('No player health found in this save')
    # rebuild with repaired offsets/sizes
    edits = sorted(texts.items(), key=lambda kv: recs[kv[0]][3])
    out = bytearray(data)
    for i, nb in reversed(edits):
        off, size = recs[i][3], recs[i][4]
        out[off:off + size] = nb
    new_recs = [r[:] for r in recs]
    for i, nb in edits:
        off, size = recs[i][3], recs[i][4]
        delta = len(nb) - size
        new_recs[i][4] += delta
        for j, r in enumerate(recs):
            if r[3] > off:
                new_recs[j][3] += delta
    for j, r in enumerate(new_recs):
        struct.pack_into('<IIIII', out, 16 + 20 * j, *r)
    # self-check: every block parses; untouched blocks byte-identical
    for j, r in enumerate(new_recs):
        blk = bytes(out[r[3]:r[3] + r[4]])
        json.loads(blk)
        if j not in texts and blk != data[recs[j][3]:recs[j][3] + recs[j][4]]:
            raise ValueError('Self-check failed: block %d changed unexpectedly' % j)
    if bytes(out[:16]) != data[:16]:
        raise ValueError('Header changed')
    return bytes(out), report

