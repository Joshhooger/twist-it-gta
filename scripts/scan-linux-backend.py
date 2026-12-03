"""Check the readable Linux backend for accidental credentials or Windows binaries."""
from pathlib import Path
import re, json

root = Path(__file__).resolve().parents[1]
backend = root / 'dist/linux/linux-unpacked/resources/backend'
pattern = re.compile(r'(?:AIza[0-9A-Za-z_-]{30,}|AQ\.[0-9A-Za-z_-]{25,}|gh[pousr]_[0-9A-Za-z]{25,}|github_pat_[0-9A-Za-z_]{25,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)')
files = [p for p in backend.rglob('*') if p.is_file()]
assert files, 'No packaged backend'
assert not any(p.suffix.lower() in {'.exe', '.pyc'} for p in files)
for p in files:
    if p.suffix in {'.py', '.json'}:
        assert not pattern.search(p.read_text(encoding='utf-8')), p.name
report = {'backendFiles': len(files), 'credentialMatches': 0, 'windowsExecutables': 0, 'pythonBytecode': 0}
(root / 'build/linux-backend-scan.json').write_text(json.dumps(report, indent=2))
print(report)
