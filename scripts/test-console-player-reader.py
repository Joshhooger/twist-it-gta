"""Offline fixtures against the installed upstream helper. No account credentials used."""
import importlib.util,json,sys,tempfile,sqlite3
from pathlib import Path
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('transfer_helper',root/'app/console-transfer.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
resources=Path(sys.argv[1]);work=Path(tempfile.mkdtemp(prefix='twist-player-reader-'));host='AABBCCDDEEFF'
manifest=work/'Transfer-Metadata'/host/'manifest.json';manifest.parent.mkdir(parents=True)
doc={'format':'garlic-console-manifest','version':2,'consoleId':host,'deviceInfo':[],'users':{'00000001':{'userInfo':{'user_name':'Player One'},'accountId':'abcdef0123456789'},'00000002':{'userInfo':{'user_name':'Unlinked'},'accountId':None}}}
manifest.write_text(json.dumps(doc),encoding='utf-8')
r=m.main({'op':'users','resources':str(resources),'metadata':str(manifest)})
assert r['users']==[{'id':'00000001','name':'Player One','account':'abcdef0123456789'}] and r['unavailable']==1
doc['consoleId']='112233445566';manifest.write_text(json.dumps(doc))
try:m.main({'op':'users','resources':str(resources),'metadata':str(manifest)})
except ValueError:pass
else:raise AssertionError('Wrong-console manifest accepted')
db=work/'metadata.db'
with sqlite3.connect(db) as con:
 con.execute('CREATE TABLE user_info_tbl (user_id INTEGER,user_name TEXT,login_id TEXT,online_id TEXT,account_id INTEGER)')
 con.execute('INSERT INTO user_info_tbl VALUES (1,?,?,?,?)',('Player One','','',-1))
r=m.main({'op':'users','resources':str(resources),'metadata':str(db)})
assert r['users']==[{'id':'00000001','name':'Player One','account':'ffffffffffffffff'}]
print('Player reader tests passed: modern manifest names/IDs, unlinked filtering, wrong-console refusal, legacy SQLite and signed account conversion. No network.')
