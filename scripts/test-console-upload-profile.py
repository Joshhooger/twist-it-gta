"""Offline regression against installed GarlicTransfer; synthetic profiles/payload only."""
import importlib.util,json,sqlite3,sys,tempfile,zipfile
import subprocess
from pathlib import Path
from contextlib import closing
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('transfer_helper',root/'app/console-transfer.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
if len(sys.argv)>2:
    executable=sys.argv[2]
    def native_main(q):
        result=subprocess.run([executable,'--console'],input=json.dumps(q),text=True,capture_output=True)
        response=json.loads(result.stdout.strip().splitlines()[-1])
        if not response['ok']:raise ValueError(response['error'])
        return response['data']
    m.main=native_main
resources=Path(sys.argv[1]);sys.path.insert(0,str(resources))
from poc.dt_metadata import TEMPLATE,create_external_save

def template_row(db,table):
    columns=db.execute('PRAGMA table_info('+table+')').fetchall()
    row=db.execute('SELECT * FROM '+table+' LIMIT 1').fetchone()
    return dict(zip([c[1] for c in columns],row)) if row else {c[1]:0 if c[2]=='INTEGER' else '' for c in columns}

with tempfile.TemporaryDirectory(prefix='twist-upload-regression-') as temporary:
    work=Path(temporary);host='AABBCCDDEEFF';uid='00000001';account='abcdef0123456789'
    with closing(sqlite3.connect(TEMPLATE)) as db:
        user=template_row(db,'user_info_tbl');device=template_row(db,'device_info_tbl')
    user.update(user_id=1,user_name='Synthetic Player',uuid=account,account_id=-6066930334832433271)
    profile={'format':'garlic-console-manifest','version':2,'consoleId':host,'deviceInfo':[device],
             'users':{uid:{'userId':uid,'userInfo':user,'accountId':account,'registry':{'0x1234':'0102'}}}}
    manifest=work/'Transfer-Metadata'/host/'manifest.json';manifest.parent.mkdir(parents=True)
    manifest.write_text(json.dumps(profile),encoding='utf-8')
    # Demonstrate original failure without using a customer's save.
    image=work/'sdimg_SAVEDATASARC0001';image.write_bytes(b'synthetic-encrypted-payload')
    try:create_external_save(str(work/'old.db'),uid,'PPSA01547',str(image),str(work/'old-assets'),source_metadata=str(manifest))
    except sqlite3.DatabaseError as exc:assert 'file is not a database' in str(exc)
    else:raise AssertionError('Old JSON-as-SQLite failure was not reproduced')
    archive=work/'input.zip'
    with zipfile.ZipFile(archive,'w') as z:z.write(image,image.name)
    job=work/'new';job.mkdir()
    result=m.main({'op':'prepare','resources':str(resources),'job':str(job),'archive':str(archive),
                   'metadata':str(manifest),'titleId':'PPSA01547','userId':uid,'userName':'Synthetic Player'})
    with closing(sqlite3.connect(result['metadata'])) as db:
        assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
        assert db.execute('SELECT user_id FROM user_info_tbl').fetchall()==[(1,)]
        assert db.execute('SELECT count(*) FROM device_info_tbl').fetchone()==(1,)
    assert json.loads(Path(result['registry']).read_text())=={uid:{'0x1234':'0102'}}
    entries=json.loads(Path(result['manifest']).read_text());files=entries['65536']['files']
    assert len(files)==1 and files[0]['path']==f'/user/home/{uid}/savedata_prospero/PPSA01547/{image.name}'
    assert files[0]['size']==image.stat().st_size
    assert manifest.read_text(encoding='utf-8')==json.dumps(profile)
    legacy_job=work/'legacy';legacy_job.mkdir()
    legacy=m.main({'op':'prepare','resources':str(resources),'job':str(legacy_job),'archive':str(archive),
                   'metadata':result['metadata'],'titleId':'PPSA01547','userId':uid,'userName':'Synthetic Player'})
    assert legacy['registry'] is None
    with closing(sqlite3.connect(legacy['metadata'])) as db:
        assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
    profile['users'][uid]['userId']='00000002'
    manifest.write_text(json.dumps(profile),encoding='utf-8');bad_job=work/'bad';bad_job.mkdir()
    try:m.main({'op':'prepare','resources':str(resources),'job':str(bad_job),'archive':str(archive),
                'metadata':str(manifest),'titleId':'PPSA01547','userId':uid,'userName':'Synthetic Player'})
    except ValueError as exc:assert 'mismatched local user ID' in str(exc)
    else:raise AssertionError('Mismatched receiving profile was accepted')
print('Passed: reproduced JSON-as-SQLite error; current upload stages valid SQLite, receiving profile, registry and payload without changing source. No console/network jobs.')
