# SPDX-License-Identifier: GPL-3.0-only
# Contains code/tables derived from Save Garage, Copyright (C) 2026 NotHGM and contributors.
# Modified for Twist It GTA; attribution/licence corrected 2026-12-04. See LICENSE and NOTICE.
"""Complete 100% checklist activity lines for real: the per-item rows behind each line, not only the counter.

progress.set_line writes a line's counter and percentage. This module writes what the game writes when
the activity is done: each hoop found and scored, each meditation spot, each course at gold, each race
won, and the counters that sum them. Values are only ever raised, so progress already in the save stays.
After the rows, every line's cached percentage and the overall 100% figure are recomputed the way
progress.py does. The rows and values follow game-written saves (all saves hold every row already).

Lines: videogames, meditation, hoops, racechallenges, shootingranges, races (with Hit 'n' Run VC best
finishes, which unlock Front & Rear Underglow), pool, minigolf, drones, bret.
"""
import json, re
import stats_named as S
import stats_rows as R
import progress as P
import weapons as w
from clothing import _joaat as J
from save_blocks import block, replace, records as block_records

STORY = J('story000')
GOLD = 4
LINES = {
    'videogames': "Video games played", 'meditation': 'Meditation spots', 'hoops': 'Basketball hoops',
    'racechallenges': 'Race challenge gold medals', 'shootingranges': 'Shooting range gold medals',
    'races': "Unique races won + Hit 'n' Run VC (front/rear underglow)", 'pool': 'Pool opponents defeated',
    'minigolf': 'Mini golf locations played', 'drones': 'Drone time trials', 'bret': "Bret's target decks",
}
HOOP_COUNTIES = {'basketballhoopsvicedalecounty': 49, 'basketballhoopsmarianacounty': 18, 'basketballhoopskellycounty': 14,
                 'basketballhoopsleonardcounty': 14, 'basketballhoopslummoxcounty': 5}
RACE_GROUPS = {'vcgroup': 10, 'thrillbillymudclubgroup': 8, 'gellhornracewaygroup': 11, 'hamletboonespeedwaygroup': 2,
               'ambrosiagroup': 2, 'lcgroup': 8}
RACE_CHALLENGES = {0x5f1c728d, 0x751cc590, 0x83bc934e, 0x9caae678, 0xf1ce4060, 0x5d16f293} | {J(n) for n in (
    'gellhornracewaydragstrip', 'mountkalagadownhillmtb', 'hamletbackyardbmx', 'mudclubairtime', 'mudclubhillclimb',
    'mudclubswamprun', 'mudclubdragstrip')}
RANGES = {'griffin3pointrange': 'beginner intermediate advanced', 'griffinhookrange': 'beginner intermediate advanced',
          'griffinlooprange': 'beginner intermediate advanced', 'griffincompoundrange': 'intermediate advanced master',
          'griffinmazerange': 'intermediate advanced master', 'griffinvillarange': 'intermediate advanced master',
          'rodgersalienrange': 'beginner intermediate advanced master', 'rodgerscopsandrobbersrange': 'beginner intermediate advanced master',
          'rodgershuntingrange': 'beginner intermediate advanced master', 'rodgersmarketrange': 'beginner intermediate advanced master',
          'rodgerssaloonrange': 'beginner intermediate advanced master', 'rodgersundeadrange': 'beginner intermediate advanced master'}
DRONE_VENUES = {'ambrosia', 'balsero', 'buckskinswamp', 'capri', 'daltonisland', 'downtown', 'draperisland', 'hamlet',
                'millport', 'moreausawmill', 'portgellhorn', 'vicebeach', 'waningsands', 'watsonbay'}
# Hit 'n' Run VC best finishes (ContentPools pool 84f50707 and ScriptContentPersistent), as a game save holds them
POOLS, PERSISTENT, VC_POOL = 0xba7a26ca, 0xc5c89169, '0x84f50707'
FINISHED, FIRST, SECOND, THIRD = 0x5bf7f75e, 0x6d65fff1, 0x7437b693, 0xafe8c284
# Ten VC race IDs, matched to the raced reference; full write confirmed in game 2026-12-05.
VC_CONTENT = (566092368577751366, 5011198388505251623, 6317117338289436623,
              6334385001094751131, 521774534752102351, 3380810845478347079, 373054022393986083, 3450806930772571095,
              2413104552787650522, 5902656830207047447)
VC_BEST = (0x7a5097fc, 0x46c130e2, 0xa798728b, 0x6ad2f905, 0x6fcc02f7, 0xb4c441aa, 0x13977f4f)
HOOP_TABLE_BLOCK = 0xe4fcc5fa


class Rows:
    def __init__(self, data):
        self.rows = S.read(data)

    def pick(self, stat, item=None, scope=None):
        h = stat if isinstance(stat, int) else J(stat)
        out = []
        for r in self.rows:
            if r['stat_hash'] != h: continue
            if item is not None and not item(r['item'].lower(), r['item_hash']): continue
            if scope is not None and not scope(r['scope'].lower(), r['scope_hash']): continue
            out.append(r)
        return out


def _ch(r, value):
    return (r['table'], r['stat_hash'], r['item_hash'], r['scope_hash'], value)


def _plan(data, keys):
    q = Rows(data); ch = []
    def at_least(rs, value):
        for r in rs:
            if r['kind'] == 'yes / no':
                if not r['value']: ch.append(_ch(r, True))
            elif r['value'] < value: ch.append(_ch(r, value))
    story = lambda s, h: h == STORY
    if 'videogames' in keys:
        at_least(q.pick('started', scope=lambda s, h: s.startswith('arcadegame')), True)
        at_least(q.pick(0x40af8eca, scope=lambda s, h: s == 'arcadegameany'), 4)
    if 'meditation' in keys:
        spots = q.pick(0xa74bee3d)
        new = sum(1 for r in spots if not r['value'])
        at_least(spots, True)
        at_least(q.pick('uniquemeditations', scope=story), len(spots))
        for r in q.pick('totalmeditations', scope=lambda s, h: s in ('story000', 'charlucia')):
            if new: ch.append(_ch(r, r['value'] + new))
    if 'hoops' in keys:
        for stat in ('hoopfound', 'hoopscored'):
            hoops = q.pick(stat, item=lambda i, h: re.fullmatch(r'basketballhoop\d+', i) is not None)
            at_least(hoops, True)
            at_least(q.pick(stat, item=lambda i, h: i == 'basketballhoopalllocations'), len(hoops))
            for county, total in HOOP_COUNTIES.items():
                at_least(q.pick(stat, item=lambda i, h, c=county: i == c), total)
    if 'racechallenges' in keys:
        medals = q.pick('highestmedal', item=lambda i, h: h in RACE_CHALLENGES, scope=story)
        at_least(medals, GOLD)
        at_least(q.pick('numgoldmedals', item=lambda i, h: i == 'racechallenges'), len(medals))
    if 'shootingranges' in keys:
        tiers = {(r, t) for r, ts in RANGES.items() for t in ts.split()}
        for r in q.pick('highestmedal', scope=lambda s, h: s in RANGES):
            if (r['scope'].lower(), r['item'].lower()) in tiers and r['value'] < GOLD: ch.append(_ch(r, GOLD))
        at_least(q.pick('unlocked', scope=lambda s, h: s in RANGES or s in ('griffin', 'rodgers')), True)
        def count(scope, item):
            if scope == 'story000': return len(tiers)
            if scope in RANGES: return 1 if item else len(RANGES[scope].split())
            return sum(1 for r, t in tiers if r.startswith(scope) and (not item or t == item))
        for medal in ('bronze', 'silver', 'gold', 'total'):
            for r in q.pick('shootingrange%smedals' % medal):
                n = count(r['scope'].lower(), r['item'].lower()) * (3 if medal == 'total' else 1)
                if r['value'] < n: ch.append(_ch(r, n))
    if 'races' in keys:
        per_race = lambda i, h: i and not i.endswith('group')
        races = q.pick('raceswon', item=per_race, scope=story)
        at_least(races, 1); at_least(q.pick('racesplayed', item=per_race, scope=story), 1)
        at_least(q.pick('racescompleted', item=per_race, scope=story), 1)
        for group, size in RACE_GROUPS.items():
            g = lambda i, h, n=group: i == n
            for stat in ('uniqueraceswon', 'uniqueracesplayed', 'firstplacereached', 'raceswon', 'racesplayed', 'racescompleted'):
                at_least(q.pick(stat, item=g, scope=story), size)
        at_least(q.pick('uniqueraceswon', item=lambda i, h: i == '', scope=story), len(races))
    if 'pool' in keys:
        venues = q.pick(0x68ea5b9f)
        at_least(venues, True)
        at_least(q.pick('gameswon', item=lambda i, h: i.startswith('pool') and i != 'pool'), 1)
        for stat in ('gameswon', 'gamesstarted', 'opponentsdefeated'):
            at_least(q.pick(stat, item=lambda i, h: i == 'pool', scope=story), len(venues))
    if 'minigolf' in keys:
        golf = lambda s, h: s in ('frontieradventuregolf', 'kinggatoradventuregolf')
        at_least(q.pick('coursecompleted', scope=golf), True)
        at_least(q.pick('gamescompleted', item=lambda i, h: i == 'holes18', scope=golf), 1)
        at_least(q.pick('golfcoursescompleted', scope=story), 2)
    if 'drones' in keys:
        venue = lambda s, h: s in DRONE_VENUES
        route = lambda i, h: i in ('routea', 'routeb', 'routec')
        at_least(q.pick('found', item=lambda i, h: i == '', scope=venue), True)
        at_least(q.pick('completionstate', item=route, scope=venue), 1)
        at_least(q.pick('attempts', item=route, scope=venue), 1)
        at_least(q.pick('routescompleted', scope=venue), 3)
        at_least(q.pick('droneracesfound', scope=story), len(DRONE_VENUES))
        at_least(q.pick('droneracesroutescompleted', scope=story), 3 * len(DRONE_VENUES))
    if 'bret' in keys:
        at_least(q.pick(0xa49f352b, scope=story), 15)
    return ch


def _array_span(raw, start):
    depth = 0
    for j in range(start, len(raw)):
        c = raw[j:j + 1]
        if c == b'[': depth += 1
        elif c == b']':
            depth -= 1
            if depth == 0: return j + 1
    raise ValueError('Block did not parse cleanly; nothing changed')


def _hoop_table(data):
    """UniqueCollectibles: each scored hoop still at (0, 0) becomes (1, 5), what the game writes for a scored hoop."""
    raw = block(data, HOOP_TABLE_BLOCK); obj = json.loads(raw)
    if w.dumps(obj) != raw: raise ValueError('Collectibles block does not round-trip exactly')
    t = obj['$0x7a47cb05']['$0xe4fcc5fa']['$0xbc515b02']
    keys = [x & 0xffffffff for x in w.arr(t['$0x2c99b768'])]
    times = w.arr(t['$0xa7cc5745']); flags = w.arr(t['$0xcab27d5f'])
    hoops = {J('basketballhoop%d' % n) for n in range(100)}; n = 0
    for i, k in enumerate(keys):
        if k in hoops and not times[i] and not flags[i]:
            times[i] = 1; flags[i] = 5; n += 1
    return (replace(data, {HOOP_TABLE_BLOCK: w.dumps(obj)}), n) if n else (data, 0)


def _vc_records(data):
    out = data; changed = []
    raw = block(out, POOLS); obj = json.loads(raw)
    if w.dumps(obj) != raw: raise ValueError('Content pools block does not round-trip exactly')
    def pools(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if k == '$0x86ed7191': return v
                r = pools(v)
                if r is not None: return r
    plist = pools(obj)
    vc = next((p for p in plist or [] if p.get('$key') == VC_POOL), None)
    if vc is None: return data, ['skipped (no VC pool in this save yet)']
    have = {(e['$0x7ba4461c'], int(e['$0x98bab591']['$data'], 16)) for e in vc['$0xee18971a']}
    add = [(c, u) for c in VC_CONTENT for u in (FINISHED, FIRST, SECOND, THIRD) if (c, u) not in have]
    for c, u in add: vc['$0xee18971a'].append({'$0x7ba4461c': c, '$0x98bab591': {'$data': '0x%08x' % u}})
    if add: out = replace(out, {POOLS: w.dumps(obj)}); changed.append('pools')
    # ScriptContentPersistent has floats, so edit its best-finish list as text.
    raw = block(out, PERSISTENT)
    anchor = raw.index(b'"$0x0924889d"'); start = raw.index(b'[', anchor); end = _array_span(raw, start)
    entries = json.loads(raw[start:end]); found = set(); edited = False
    for e in entries:
        k = int(e['$0x6098a50e']['$data'], 16)
        if k in VC_BEST:
            found.add(k)
            if e['$0xf4e53011'] & 0xffffffff in (FINISHED, SECOND, THIRD) or e['$0xf4e53011'] == 0:
                e['$0xf4e53011'] = FIRST; edited = True
    for k in VC_BEST:
        if k not in found: entries.append({'$0x6098a50e': {'$data': '0x%08x' % k}, '$0xf4e53011': FIRST}); edited = True
    if edited:
        text = json.dumps(entries, separators=(',', ':')).encode()
        new = raw[:start] + text + raw[end:]; json.loads(new)
        out = replace(out, {PERSISTENT: new}); changed.append('best finishes')
    return out, changed


def refresh(data):
    """Each line's cached percentage from its counter, then the overall figure, as progress.py computes them."""
    out = data
    rows = S.read(out); idx = P._index(rows); pct, overall = P._cached(rows)
    for key, qual, label, of, _w, unit, counter, editable in P.LINES:
        if not counter or not of: continue
        c = idx.get((P._hash(counter[0]), P._hash(counter[1]), P._hash(counter[2])))
        p = pct.get(P._hash(qual))
        if c is None or p is None: continue
        want = P._pct(min(c['value'], of), of)
        if p['value'] < want - 1e-6:
            out = S.set_value(out, p['table'], p['index'], want, expected=p['value'])
    rows = S.read(out); pct, overall = P._cached(rows); acc = 0.0
    for _k, q, _l, _o, weight, _u, _c, _e in P.LINES:
        row = pct.get(P._hash(q))
        if row is None: return out
        acc = P._f32(acc + P._f32(P._f32(weight / 100.0) * P._f32(row['value'])))
    if overall is not None and abs(overall['value'] - acc) > 1e-6:
        out = S.set_value(out, overall['table'], overall['index'], acc, expected=overall['value'])
    return out


def read(data):
    before = P.read(data)
    lines = {l['key']: l for l in before['lines']}
    key_of = {'videogames': 'videogames', 'meditation': 'meditation', 'hoops': 'hoops', 'racechallenges': 'racechallenges',
              'shootingranges': 'shootingranges', 'races': 'races', 'pool': 'pool', 'minigolf': 'minigolf', 'drones': 'drones', 'bret': 'bret'}
    out = []
    for k, label in LINES.items():
        l = lines.get(key_of[k], {})
        todo = len(_plan(data, {k}))
        out.append({'key': k, 'label': label, 'count': l.get('count'), 'of': l.get('of'), 'percent': l.get('percent'),
                    'done': todo == 0 and (k != 'races' or _vc_done(data)), 'rowsToWrite': todo})
    return {'lines': out, 'overall': before['overall']}


def _vc_done(data):
    try: return _vc_records(data)[1] in ([], ['skipped (no VC pool in this save yet)'])
    except (ValueError, KeyError): return True


def apply(data, keys):
    keys = set(keys or LINES)
    if not keys <= set(LINES): raise ValueError('Unknown activity line')
    out, rep = R.upsert(data, _plan(data, keys))
    extra = []
    if 'hoops' in keys:
        out, n = _hoop_table(out)
        if n: extra.append('%d hoops marked scored on the map' % n)
    if 'races' in keys:
        out, changed = _vc_records(out); extra += ["Hit 'n' Run VC " + c for c in changed]
    out = refresh(out)
    if out == data: raise ValueError('Those lines are already complete; nothing changed')
    allowed = {S._stats_block(data)[1][S._stats_block(data)[0]][0], HOOP_TABLE_BLOCK, POOLS, PERSISTENT}
    for r in block_records(data):
        if r[0] not in allowed and block(out, r[0]) != block(data, r[0]): raise ValueError('An unrelated block changed; nothing was saved')
    left = {k for k in keys if _plan(out, {k})}
    if left: raise ValueError('Completion failed read-back for: ' + ', '.join(sorted(left)))
    return out, {'lines': sorted(keys), 'rowsChanged': rep['set'], 'rowsAdded': rep['added'], 'extra': extra,
                 'overall': P.read(out)['overall']}
