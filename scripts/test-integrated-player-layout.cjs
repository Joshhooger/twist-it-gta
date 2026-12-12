'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('assert');
const root=path.resolve(__dirname,'..'),vendor=path.join(root,'vendor/garlic-transfer'),python=process.argv[2]||path.join(process.env.LOCALAPPDATA||'', 'Programs/GarlicTransfer/resources/python/python.exe');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'twist-player-layout-')),host='001122334455';
try{
 const code=`import sys,sqlite3,json
from pathlib import Path
sys.path.insert(0,sys.argv[1])
import poc.dt_backend as backend
from poc.dt_console_manifest import capture_console_manifest
library=Path(sys.argv[2])
def fake_download(options):
    assert options['metadataOnly'] is True
    assert options['_consoleHandle']==str(library/'Transfer-Metadata'/'${host}')
    db=Path(options['output'])/'metadata.db'
    con=sqlite3.connect(db)
    con.execute('CREATE TABLE user_info_tbl(user_id INTEGER,user_name TEXT,login_id TEXT,online_id TEXT,uuid TEXT)')
    con.execute('INSERT INTO user_info_tbl VALUES(1,?,?,?,?)',('Fixture player','','','1111222233334444'))
    con.execute('CREATE TABLE device_info_tbl(id INTEGER)');con.commit();con.close()
    capture_console_manifest(options['_consoleHandle'],db,{})
backend.download_session=fake_download
backend.download({'hostId':'${host}','libraryRoot':str(library),'consoleManifest':True,'metadataOnly':True})
`;
 const made=cp.spawnSync(python,['-B','-c',code,vendor,temp],{encoding:'utf8',windowsHide:true});assert.equal(made.status,0,made.stderr);
 const {resolveMetadata}=require('../vendor/garlic-transfer/electron/download_layout.cjs'),{resolveUserMetadata}=require('../app/console-user-metadata.cjs');
 const metadata=resolveUserMetadata(temp,host,resolveMetadata);assert.equal(metadata,path.join(temp,'Transfer-Metadata',host,'manifest.json'));
 const read=cp.spawnSync(python,['-B',path.join(root,'app/console-transfer.py')],{input:JSON.stringify({op:'users',resources:vendor,metadata}),encoding:'utf8',windowsHide:true});const result=JSON.parse(read.stdout);assert(result.ok,read.stdout);assert.deepEqual(result.data.users,[{id:'00000001',name:'Fixture player',account:'1111222233334444'}]);
 assert.throws(()=>resolveUserMetadata(temp,'aabbccddeeff',resolveMetadata),/No saved players/);
 console.log('PASS: real upstream consoleManifest download layout -> host-scoped manifest -> real Twist It player reader; names/accounts match; another console refused; no network');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
