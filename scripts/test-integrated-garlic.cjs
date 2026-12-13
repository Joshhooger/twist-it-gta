'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert'),{EventEmitter}=require('events');
const {Profile,DeviceLogin,backend}=require('../app/garlic-bundled.cjs');
const {IntegratedTransfer}=require('../app/integrated-transfer.cjs');
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'twist-builtin-test-'));
 try{
  const appData=path.join(root,'appdata'),old=path.join(appData,'garlic-transfer');fs.mkdirSync(old,{recursive:true});
  const library=path.join(root,'old-library');fs.mkdirSync(library);
  const legacy='workerKey=fixture-key\noutput='+library+'\nuseRemoteOracle=true\n';fs.writeFileSync(path.join(old,'config.ini'),legacy);
  const identity={hostId:'001122334455',systemVersion:'01000000'},pairdir=path.join(old,'pairings','001122334455-01000000');fs.mkdirSync(pairdir,{recursive:true});fs.writeFileSync(path.join(pairdir,'pairing-prefix.bin'),Buffer.alloc(32,7));
  const profile=new Profile({root:path.join(root,'own'),appData,documents:root});assert(!profile.read().found);profile.importExisting();assert.equal(profile.read().key,'fixture-key');assert.equal(fs.readFileSync(path.join(old,'config.ini'),'utf8'),legacy);assert(fs.existsSync(path.join(profile.root,'pairings','001122334455-01000000/pairing-prefix.bin')));
  let pending;const login=new DeviceLogin({profile,authorize:async opts=>{await opts.onPending({userCode:'CODE',verificationUri:'https://garlicsaves.com/approve'});await opts.openExternal('https://garlicsaves.com/approve');return {workerKey:'new-secret-key',installationId:'fixture-install',authorizedUser:'Fixture'};},openExternal:async uri=>{assert.equal(new URL(uri).origin,'https://garlicsaves.com');}});
  login.start();await login.task;assert.equal(login.view().status,'done');assert.equal(profile.read().key,'new-secret-key');assert(!JSON.stringify(login.view()).includes('new-secret-key'));
  const cancelled=new DeviceLogin({profile,authorize:()=>new Promise(r=>pending=r),openExternal:async()=>{}});cancelled.start();cancelled.cancel();pending({workerKey:'must-not-save',installationId:'fixture'});await cancelled.task;assert.equal(profile.read().key,'new-secret-key');
  const unsafe=new DeviceLogin({profile,authorize:async opts=>{await opts.onPending({userCode:'CODE',verificationUri:'https://example.invalid/steal'});return {workerKey:'bad'};},openExternal:async()=>{throw Error('Unsafe browser opened');}});unsafe.start();await unsafe.task;assert.equal(unsafe.view().status,'failed');assert.equal(profile.read().key,'new-secret-key');
  const resources=path.join(root,'resources'),bundled=path.join(resources,'garlic');fs.mkdirSync(path.join(bundled,'python',process.platform==='win32'?'':'bin'),{recursive:true});fs.writeFileSync(path.join(bundled,'UPSTREAM.json'),JSON.stringify({tag:'v0.4.26'}));fs.writeFileSync(path.join(bundled,'python',process.platform==='win32'?'python.exe':'bin/python3'),'fixture');assert(backend({resources,source:'missing'}).bundled);
  const states=[],spawned=[];let existing=false,activeChild;
  const modules={
   'pairing_store.cjs':{pairingPrefixPath:()=>path.join(root,'new-prefix.bin'),existingPairingPrefix:()=>existing?path.join(root,'new-prefix.bin'):null},
   'remote_oracle.cjs':{startRemoteOracle:async()=>({port:12345}),stopRemoteOracle:()=>{}},
   'download_layout.cjs':{resolveMetadata:()=>path.join(root,'manifest.json')}
  };
  const e=new IntegratedTransfer({root:path.join(root,'transfer'),appData,documents:root,engine:{},processRunning:()=>false,notify:s=>states.push(s),requireModule:p=>modules[path.basename(p)],spawn:(_exe,args)=>{
   spawned.push(args);const child=activeChild=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.kill=()=>{};let sent=false;child.stdin=new EventEmitter();child.stdin.end=txt=>{if(sent)return;sent=true;const q=JSON.parse(txt);assert.equal(q.oraclePort,12345);process.nextTick(()=>{if(args.includes('poc.dt_pair')){existing=true;child.stdout.emit('data',JSON.stringify({type:'paired'})+'\n');}else{assert.equal(q.metadataOnly,true);assert.equal(q.consoleManifest,true);assert(q.libraryRoot);assert(!q.entryIds);fs.writeFileSync(path.join(root,'manifest.json'),'{}');child.stdout.emit('data',JSON.stringify({type:'done',metadataOnly:true})+'\n');}child.emit('close',0);});};return child;}});
  e.installed=()=>({bundled:true,resources:root,asar:root,python:'fixture',profile:e.bundledProfile.root});e.bundledProfile.write({workerKey:'fixture-key'});e.consoles=[{...identity,firmware:identity.systemVersion,host:'192.0.2.1',seen:Date.now()}];
  e.helper=async(_i,q)=>{assert.equal(q.op,'users');return {users:[{name:'Fixture',account:'1111222233334444'}]};};
  assert.equal(e.pairingStatus(identity.hostId).paired,false);assert.equal(e.pairingStatus('').state,'choose');
  assert.equal((await e.users(identity.hostId)).setupRequired,'pair');
  await assert.rejects(()=>e.setupConsole(identity.hostId,'players'),/Pair/);
  await e.setupConsole(identity.hostId,'pair');for(let i=0;i<20&&e.active;i++)await tick();assert.equal(e.snapshot().status,'done');assert.equal(e.pairingStatus(identity.hostId).paired,true);assert.equal(e.pairingStatus(identity.hostId).playersLoaded,false);assert.equal((await e.users(identity.hostId)).setupRequired,'players');
  await e.setupConsole(identity.hostId,'players');for(let i=0;i<20&&e.active;i++)await tick();assert.equal(e.snapshot().status,'done');assert.equal(e.pairingStatus(identity.hostId).playersLoaded,true);assert.equal(spawned.length,2);assert(fs.existsSync(path.join(e.bundledProfile.root,'account-list.json')));
  assert.equal(fs.readFileSync(path.join(old,'config.ini'),'utf8'),legacy);
  console.log('PASS: bundled backend without installed EXE; device approval saves key without renderer exposure; late cancelled credentials ignored; URL guard; legacy setup copied, unchanged; pair/metadata-only setup with fake relay/child; no network or console jobs');
 }finally{fs.rmSync(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
