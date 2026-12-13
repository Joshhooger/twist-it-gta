"""Isolated, relocatable Linux runtime. No system Python packages are changed."""
from pathlib import Path
import hashlib,tarfile,urllib.request,subprocess,sys
assert sys.platform=='linux'
root=Path(__file__).resolve().parents[1]/'build/linux-python'
root.mkdir(parents=True,exist_ok=True)
name='cpython-3.12.16+20261124-x86_64-unknown-linux-gnu-install_only.tar.gz'
archive=root/name
if not archive.exists():
 urllib.request.urlretrieve('https://github.com/astral-sh/python-build-standalone/releases/download/20261124/'+name.replace('+','%2B'),archive)
assert hashlib.sha256(archive.read_bytes()).hexdigest()=='6774c7f49ee21c1723f7ac91961a5bf9f3ee3ae6e4d82ff58bd358958b546461'
if not (root/'python').exists():
 with tarfile.open(archive) as t:
  for m in t.getmembers():
   assert (root/m.name).resolve().is_relative_to(root.resolve())
   assert m.isfile() or m.isdir() or m.issym() or m.islnk()
   if m.issym(): assert (root/m.name).parent.joinpath(m.linkname).resolve().is_relative_to(root.resolve())
   if m.islnk(): assert (root/m.linkname).resolve().is_relative_to(root.resolve())
  t.extractall(root)
subprocess.run([str(root/'python/bin/python3'),'-m','pip','install','--disable-pip-version-check','cryptography==44.0.3','psutil==7.0.0','lz4==4.4.3','cffi==2.1.1','pycparser==3.12'],check=True)
