"""Fetch an isolated portable build Python; never installs or edits PATH."""
from pathlib import Path
import urllib.request, json, tarfile, hashlib
root=Path(__file__).resolve().parents[1]/'build/tooling'
root.mkdir(parents=True,exist_ok=True)
with urllib.request.urlopen('https://api.github.com/repos/astral-sh/python-build-standalone/releases/tags/20261124',timeout=45) as r: release=json.load(r)
asset=next(a for a in release['assets'] if a['name']=='cpython-3.12.16+20261124-x86_64-pc-windows-msvc-install_only.tar.gz')
archive=root/asset['name']
if not archive.exists(): urllib.request.urlretrieve(asset['browser_download_url'],archive)
digest=hashlib.sha256(archive.read_bytes()).hexdigest()
if asset.get('digest'): assert asset['digest']=='sha256:'+digest
with tarfile.open(archive) as tar:
    for member in tar.getmembers():
        assert (root/member.name).resolve().is_relative_to(root.resolve())
    tar.extractall(root,filter='data')
print(json.dumps({'python':str(root/'python/python.exe'),'sha256':digest,'version':'3.12.16'}))
