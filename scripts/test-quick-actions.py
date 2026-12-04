"""Optional real-save regression: python scripts/test-quick-actions.py package.zip member."""
import sys, tempfile, zipfile
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'app'))
import backend
import character_extras as extras

def test(package, member):
    original = Path(package).read_bytes()
    with zipfile.ZipFile(package) as z:
        before = {n: z.read(n) for n in z.namelist() if not n.endswith('/')}
    raw = before[member]
    after, report = extras.apply_all(raw)
    assert after != raw and report['applied']
    checked = extras.read(after)
    assert all(b['lowest'] >= b['max'] for b in checked['bars'])
    assert all(c['have'] >= c['most'] for c in checked['consumables'])
    assert all(g['owned'] for g in checked['gyms'])
    assert all(e['reopened'] for e in checked['events'] if e['available'])
    try:
        extras.apply_all(after)
        raise AssertionError('No-op was accepted')
    except ValueError as e:
        assert 'already' in str(e)
    # An unavailable early-chapter event must never be manufactured.
    state = extras.read(raw)
    state['events'] = []
    with patch.object(extras, 'read', side_effect=[state, checked]):
        _, early = extras.apply_all(raw)
        assert 'events' not in early['applied']
    with tempfile.TemporaryDirectory() as tmp:
        output = str(Path(tmp) / 'result.zip')
        q = dict(op='charextras_apply_all', input=package, member=member,
                 output=output, acknowledged=True)
        result = backend.main(q)
        assert result['other_files_unchanged']
        with zipfile.ZipFile(output) as z:
            assert all(z.read(n) == data for n, data in before.items() if n != member)
            assert z.read(member) == after
        Path(output).unlink()
        # A failure after the first in-memory change leaves no partial package.
        with patch.object(backend.CHAREX, 'fill_consumables', side_effect=ValueError('forced failure')):
            try:
                backend.main(q)
                raise AssertionError('Failure was accepted')
            except ValueError as e:
                assert 'forced failure' in str(e)
        assert not Path(output).exists()
        try:
            backend.main({**q, 'acknowledged': False})
            raise AssertionError('Acknowledgement was bypassed')
        except ValueError:
            pass
    assert Path(package).read_bytes() == original
    print('PASS: read-back, no-op, early events, selected slot only, atomic failure, acknowledgement, original unchanged')
    print('Applied:', ', '.join(report['applied']))

if __name__ == '__main__':
    test(*sys.argv[1:])
