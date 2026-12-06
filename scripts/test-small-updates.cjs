'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),zlib=require('zlib'),assert=require('assert'),cp=require('child_process');
const U=require('../app/small-updates.cjs');
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
const wrap=m=>{const signed=JSON.stringify(m);return {signed,signature:crypto.sign(null,Buffer.from(signed),privateKey).toString('base64')};};
const env={current:'2.2.4',buildId:'test-build',electron:'28.3.3'};
function fixture(root){
 const files=['resources/app.asar','Corresponding-Source.zip','SOURCE.json'].map(p=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),'before');return {path:p,before:U.hash(Buffer.from('before')),after:U.hash(Buffer.from('after'))};});
 const bytes=zlib.gzipSync(Buffer.from(JSON.stringify(Object.fromEntries(files.map(f=>[f.path,Buffer.from('after').toString('base64')])))));
 return {bytes,m:{schema:1,from:'2.2.4',to:'2.2.5',baseBuildId:'test-build',electron:'28.3.3',payloadName:'test.twupdate',payloadUrl:'https://github.com/Joshhooger/twist-it-gta/releases/download/v2.2.5/test.twupdate',bytes:bytes.length,sha256:U.hash(bytes),files}};
}
(async()=>{
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'twist-updater-test-'));const root=path.join(work,'install');fs.mkdirSync(root);const {bytes,m}=fixture(root);
 assert.equal(U.verify(wrap(m),publicKey,env).to,'2.2.5');
 for(const change of [{from:'2.2.3'},{baseBuildId:'other'},{electron:'99.0.0'},{to:'2.2.4'},{payloadUrl:'https://evil.invalid/test.twupdate'},{files:[...m.files,{path:'../escape',before:null,after:'a'.repeat(64)}]},{files:[m.files[0]]}])assert.throws(()=>U.verify(wrap({...m,...change}),publicKey,env));
 const tampered=wrap(m);tampered.signed+=' ';assert.throws(()=>U.verify(tampered,publicKey,env),/signature/);
 assert.throws(()=>U.stage(root,path.join(work,'bad'),m,Buffer.from('bad')),/integrity/);
 const staged=path.join(work,'staged');U.stage(root,staged,m,bytes);assert.equal(fs.readFileSync(path.join(staged,'new/0'),'utf8'),'after');
 fs.writeFileSync(path.join(root,'SOURCE.json'),'changed');assert.throws(()=>U.checkBase(root,m),/differ/);fs.writeFileSync(path.join(root,'SOURCE.json'),'before');
 assert.throws(()=>U.target(root,'resources/core/../outside'),/Unsafe/);
 let fetched=0;const updater=U.create({...env,installRoot:root,updatesRoot:path.join(work,'updates'),key:publicKey,fetcher:async()=>{fetched++;return new Response(JSON.stringify(wrap(m)));}});
 const release={version:'2.2.5',assets:[{name:'Twist-It-GTA-2.2.5-from-2.2.4-update.json',state:'uploaded',size:100,browser_download_url:'https://github.com/Joshhooger/twist-it-gta/releases/download/v2.2.5/test-update.json'}]};
 assert((await updater.offer(release)).bytes);assert.equal(fetched,1);
 if(process.platform==='win32'){
  for(const success of [true,false]){
   const install=path.join(work,success?'success':'rollback');fs.mkdirSync(install);const f=fixture(install),dir=path.join(work,success?'success-stage':'rollback-stage');U.stage(install,dir,f.m,f.bytes);
   const exe=path.join(install,'test-app.cmd');fs.writeFileSync(exe,success?`@echo off\r\necho ready > "${path.join(dir,'healthy')}"\r\n`:'@echo off\r\nexit /b 1\r\n');
   const plan=path.join(dir,'plan.json');fs.writeFileSync(plan,JSON.stringify({root:install,exe,pid:2147483000,userData:work,token:crypto.randomUUID(),files:f.m.files,healthTimeoutSeconds:5}));
   const r=cp.spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.resolve('app/apply-small-update.ps1'),'-Plan',plan],{windowsHide:true,timeout:30000,encoding:'utf8'});
   const status=fs.readFileSync(path.join(dir,'status.txt'),'utf8');assert(status.startsWith(success?'complete':'rolled-back'),status+' '+r.stderr);for(const file of f.m.files)assert.equal(fs.readFileSync(path.join(install,file.path),'utf8'),success?'after':'before');
  }
 }
 console.log('Passed: signature/tampering, version/build/runtime, paths, source bundle, corrupt download, base hashes, discovery, real Windows apply/restart-health and failed-health rollback. Fixtures: '+work);
})().catch(e=>{console.error(e);process.exitCode=1;});
