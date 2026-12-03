"""The 100% completion checklist: the 35 lines the game shows, the overall figure, and editing.

The game caches each line's percentage and the overall figure as statistics in block 0x0635cbd9:
TotalProgressMade with the line's own qualifier for each line, and TotalProgressMade with NO
qualifier for the overall. The overall is a weighted sum of the cached line percentages,
accumulated in float32 in screen order:

    overall = SUM over the 35 lines of float32(float32(weight / 100) * float32(line percentage))

VERIFIED ON JOSH'S SLOT 4 (2026-11-27): all 35 qualifiers were found by hash, and recomputing the
sum from the cached percentages reproduced the stored overall exactly (72.272575 both ways).

WHY A LINE NEEDS TWO EDITS. The counter the stats screen lists and the percentage the completion
figure uses are separate rows, and the game does not recompute one from the other on load. Slot 4
proves it: BASKETBALL HOOPS has a counter of 0 and a cached percentage of 100, and that 100 is
counted in the 72.27%. So `set_line` writes the counter, the line's cached percentage, and the
overall figure together, then reads all three back.

The relation percentage = counter / total holds for 24 of the 26 lines that have a counter. It does
NOT hold for OPTIONAL TASKS COMPLETED (56 of 100 caches as 55.44), which is weighted internally, so
that line is left read-only. Lines with no counter, or no total, are read-only too.

A line's own per-item rows - which hoops, which collectibles - are NOT touched. Setting a line makes
the stats screen and the completion figure read right; it does not place pickups on the map.
"""
import importlib.util, os, struct

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STATSN = _load('stats_named')

PROGRESS_STAT = 'TotalProgressMade'


class ProgressError(ValueError):
    pass


# (key, qualifier, label, out of, weight, unit, counter (stat, qualifier, owner), editable)
LINES = (
    ('story', 'story', 'STORY COMPLETION', None, 50, 'percent', None, False),
    ('optionaltasks', 'optionaltasks', 'OPTIONAL TASKS COMPLETED', 100, 6, 'count', ('sidetaskscompleted', None, 'story000'), False),
    ('gangs', 'allgangs', 'GANG OPERATIONS CLEARED', 39, 3, 'count', ('ganglocationscleared', 'allgangs', 'story000'), True),
    ('bankjobs', 'bankrobbery', 'BANK JOBS FULLY COMPLETED', 22, 2, 'count', ('0x85209c63', 'bankrobbery', 'story000'), True),
    ('paydayloans', 'paydayloanrobbery', 'PAYDAY LOAN JOBS FULLY COMPLETED', 7, 2, 'count', ('0x85209c63', 'paydayloanrobbery', 'story000'), True),
    ('smashngrabs', 'smashngrabsrobbery', "SMASH 'N' GRABS FULLY COMPLETED", 34, 2, 'count', ('0x85209c63', 'smashngrabsrobbery', 'story000'), True),
    ('stickups', 'holdupsrobbery', 'STICK UPS FULLY COMPLETED', 50, 2, 'count', ('0x85209c63', 'holdupsrobbery', 'story000'), True),
    ('narcotics', 'solddrugs', 'NARCOTICS FENCED', 100000, 2, 'dollars', ('lifetimemoneyearned', 'solddrugs', 'story000'), True),
    ('jewelry', 'soldjewelry', 'JEWELRY FENCED', 100000, 2, 'dollars', ('lifetimemoneyearned', 'soldjewelry', 'story000'), True),
    ('markedbills', 'soldcash', 'MARKED BILLS FENCED', 250000, 2, 'dollars', ('lifetimemoneyearned', 'soldcash', 'story000'), True),
    ('vaults', 'bankvaultrobbed', 'VAULTS HIT', 8, 2, 'count', ('robbedvaultsunique', None, 'story000'), True),
    ('vehiclesfenced', 'soldvehicles', 'VEHICLES FENCED', 200000, 2, 'dollars', ('lifetimemoneyearned', 'soldvehicles', 'story000'), True),
    ('kenton', 'soldkentontreasures', 'KENTON SETS COMPLETED', 5, 1, 'count', None, False),
    ('cardsets', 'soldsportscards', 'COLLECTIBLE CARD SETS FOUND', 15, 1, 'count', None, False),
    ('waink', 'wainklocations', 'WAiNK LOCATIONS SCANNED', 100, 1, 'count', None, False),
    ('underwater', '0x3c1ff692', 'UNDERWATER DISCOVERIES FOUND', 33, 1, 'count', None, False),
    ('magazines', 'booksandmagazines', 'MAGAZINES, BOOKS & COMICS FOUND', 30, 1, 'count', None, False),
    ('meditation', 'uniquemeditations', 'MEDITATION SPOTS COMPLETED', 15, 1, 'count', ('uniquemeditations', None, 'story000'), True),
    ('flamingos_or_playlists_1', '0x66d7b9dd', 'COCAINE FLAMINGOS DESTROYED or UNIQUE PLAYLISTS COMPLETED', None, 1, 'count', None, False),
    ('flamingos_or_playlists_2', '0x69ed6abb', 'COCAINE FLAMINGOS DESTROYED or UNIQUE PLAYLISTS COMPLETED', None, 1, 'count', None, False),
    ('styles', 'styles', 'DISCOVERED STYLES', 70, 1, 'count', None, False),
    ('races', 'uniqueraceswon', 'UNIQUE RACES WON', 30, 1, 'count', ('uniqueraceswon', None, 'story000'), True),
    ('racechallenges', 'racechallenges', 'RACE CHALLENGE GOLD MEDALS', 10, 1, 'count', ('numgoldmedals', 'racechallenges', 'story000'), True),
    ('shootingranges', 'shootingrangegoldmedals', 'SHOOTING RANGE GOLD MEDALS', 42, 1, 'count', ('shootingrangegoldmedals', None, 'story000'), True),
    ('videogames', 'arcadegameany', 'VIDEO GAMES PLAYED', 4, 1, 'count', ('0x40af8eca', None, 'arcadegameany'), True),
    ('pool', 'pool', 'POOL OPPONENTS DEFEATED', 5, 1, 'count', ('opponentsdefeated', 'pool', 'story000'), True),
    ('minigolf', 'golfcoursescompleted', 'MINI GOLF LOCATIONS PLAYED', 2, 1, 'count', ('golfcoursescompleted', None, 'story000'), True),
    ('hoops', 'basketballhoopalllocations', 'BASKETBALL HOOPS', 90, 1, 'count', ('hoopscored', 'basketballhoopalllocations', 'story000'), True),
    ('drones', 'droneracesroutescompleted', 'DRONE TIME TRIALS COMPLETED', 42, 1, 'count', ('droneracesroutescompleted', None, 'story000'), True),
    ('stunts', 'totalstunts', 'STUNTS COMPLETED', 300, 1, 'count', ('uniquestuntscompleted', 'totalstunts', 'story000'), True),
    ('challenges', 'challengescompleted', 'CHALLENGES COMPLETED', 70, 1, 'count', ('challengescompleted', None, 'story000'), True),
    ('bret', '0xa49f352b', "BRET'S TARGET DECKS", 15, 1, 'count', ('0xa49f352b', 'cs_bret_vogel', 'story000'), True),
    ('vehicles', 'vehiclesdiscovered', 'BASE MODEL VEHICLES', 200, 1, 'count', ('studied', '0x2b12592f', 'story000'), True),
    ('weapons', 'weaponsdiscovered', 'STANDARD ISSUE WEAPONS', 50, 1, 'count', ('studied', '0x8dc8c123', 'story000'), True),
    ('animals', 'animalsdiscovered', 'ANIMALS', 100, 1, 'count', ('studied', 'animals', 'story000'), True),
)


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


def _f32(x):
    return struct.unpack('<f', struct.pack('<f', x))[0]


def _hash(q):
    return 0 if not q else (int(q, 16) if isinstance(q, str) and q.startswith('0x') else joaat(q))


def _pct(value, of):
    return _f32(min(value, of) / float(of) * 100.0)


def _index(rows):
    out = {}
    for r in rows:
        out.setdefault(((r['stat_hash'] or 0) & 0xffffffff, (r['item_hash'] or 0) & 0xffffffff,
                        (r['scope_hash'] or 0) & 0xffffffff), r)
    return out


def _cached(rows):
    pct, overall = {}, None
    for r in rows:
        if r['stat'] != PROGRESS_STAT:
            continue
        h = (r['item_hash'] or 0) & 0xffffffff
        if h == 0:
            overall = r
        else:
            pct[h] = r
    return pct, overall


def read(data):
    rows = STATSN.read(data)
    pct, overall = _cached(rows)
    idx = _index(rows)
    out, acc, missing = [], 0.0, 0
    for key, qual, label, of, weight, unit, counter, editable in LINES:
        p = pct.get(_hash(qual))
        if p is None:
            missing += 1
        else:
            acc = _f32(acc + _f32(_f32(weight / 100.0) * _f32(p['value'])))
        c = None
        if counter:
            c = idx.get((_hash(counter[0]), _hash(counter[1]), _hash(counter[2])))
        out.append({'key': key, 'label': label, 'percent': None if p is None else p['value'],
                    'count': None if c is None else c['value'], 'of': of, 'weight': weight,
                    'unit': unit, 'editable': bool(editable and p is not None and c is not None)})
    return {'lines': out, 'overall': None if overall is None else overall['value'],
            'recomputed': acc, 'missing': missing,
            'agrees': overall is not None and not missing and abs(acc - overall['value']) < 0.001}


def set_line(data, key, value):
    """Set one checklist line: its counter, its cached percentage, and the overall figure."""
    line = next((l for l in LINES if l[0] == key), None)
    if line is None:
        raise ProgressError('Unknown checklist line')
    _k, qual, label, of, _w, unit, counter, editable = line
    if not editable:
        raise ProgressError('%s cannot be set here' % label)
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= of:
        raise ProgressError('%s runs from 0 to %s' % (label, of))

    if not read(data)['agrees']:
        raise ProgressError('The checklist does not match its stored total; editing this save is not supported')
    out = data
    rows = STATSN.read(out)
    idx, (pct, overall) = _index(rows), _cached(rows)
    c = idx.get((_hash(counter[0]), _hash(counter[1]), _hash(counter[2])))
    p = pct.get(_hash(qual))
    if c is None or p is None or overall is None:
        raise ProgressError('%s is not in this save; nothing was changed' % label)
    before = {'count': c['value'], 'percent': p['value'], 'overall': overall['value']}
    if c['value'] != value:
        out = STATSN.set_value(out, c['table'], c['index'], value, expected=c['value'])
    want = _pct(value, of)
    rows = STATSN.read(out)
    _idx, (pct, overall) = _index(rows), _cached(rows)
    p = pct[_hash(qual)]
    if abs(p['value'] - want) > 1e-6:
        out = STATSN.set_value(out, p['table'], p['index'], want, expected=p['value'])

    # the overall figure, recomputed from every cached percentage as the game accumulates it
    rows = STATSN.read(out)
    pct, overall = _cached(rows)
    acc = 0.0
    for _key, q, _label, _of, weight, _u, _c, _e in LINES:
        row = pct.get(_hash(q))
        if row is None:
            raise ProgressError('A checklist line is missing from this save; nothing more written')
        acc = _f32(acc + _f32(_f32(weight / 100.0) * _f32(row['value'])))
    if abs(overall['value'] - acc) > 1e-6:
        out = STATSN.set_value(out, overall['table'], overall['index'], acc, expected=overall['value'])

    after = read(out)
    got = next(l for l in after['lines'] if l['key'] == key)
    if got['count'] != value or abs(got['percent'] - want) > 1e-6 or not after['agrees']:
        raise ProgressError('%s did not read back correctly; nothing was written' % label)
    return out, {'label': label, 'from': before['count'], 'to': value,
                 'percent': want, 'overall_from': before['overall'], 'overall_to': after['overall']}
