'use strict';
// Installer download from the app, and reporting how the last small update ended.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),vm=require('node:vm');
const R=require('../app/release-updates.cjs'),U=require('../app/small-updates.cjs');
const base='https://github.com/Joshhooger/twist-it-gta/releases/download/v9.0.0/';
const exe=Buffer.from('MZ fake installer bytes');const sha=crypto.createHash('sha256').update(exe).digest('hex');
function release(sums,size=exe.length){return {tag_name:'v9.0.0',draft:false,prerelease:false,body:'notes',assets:[
 {name:'Twist-It-GTA-9.0.0-Setup.exe',state:'uploaded',size,browser_download_url:base+'Twist-It-GTA-9.0.0-Setup.exe'},
 ...(sums===null?[]:[{name:'SHA256SUMS.txt',state:'uploaded',size:200,browser_download_url:base+'SHA256SUMS.txt'}])]};}
function fetcher(rel,{sums,body=exe,url=''}={}){return async u=>{
 if(u.includes('api.github.com'))return new Response(JSON.stringify(rel));
 if(u.endsWith('SHA256SUMS.txt'))return new Response(sums);
 const r=new Response(body);if(url)Object.defineProperty(r,'url',{value:url});return r;};}
(async()=>{
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'twist-update-fixes-'));
 // 1. good download with a listed checksum
 let c=R.createChecker({current:'2.2.12',fetcher:fetcher(release(),{sums:`${sha}  Twist-It-GTA-9.0.0-Setup.exe\n`})});
 let r=await c.saveInstaller({dir:path.join(work,'a')});
 assert.equal(fs.readFileSync(r.file).toString(),exe.toString());assert.equal(r.checksumListed,true);assert(!fs.existsSync(r.file+'.part'));
 // 2. checksum mismatch is refused and nothing is saved
 c=R.createChecker({current:'2.2.12',fetcher:fetcher(release(),{sums:`${'0'.repeat(64)}  Twist-It-GTA-9.0.0-Setup.exe\n`})});
 await assert.rejects(c.saveInstaller({dir:path.join(work,'b')}),/checksum/);assert(!fs.existsSync(path.join(work,'b','Twist-It-GTA-9.0.0-Setup.exe')));
 // 3. size different from the release listing
 c=R.createChecker({current:'2.2.12',fetcher:fetcher(release(null,exe.length+5))});
 await assert.rejects(c.saveInstaller({dir:path.join(work,'c')}),/incomplete/);
 c=R.createChecker({current:'2.2.12',fetcher:fetcher(release(null,4))});
 await assert.rejects(c.saveInstaller({dir:path.join(work,'c')}),/larger than expected/);
 // 4. redirected to an unexpected host
 c=R.createChecker({current:'2.2.12',fetcher:fetcher(release(null),{url:'https://example.com/x.exe'})});
 await assert.rejects(c.saveInstaller({dir:path.join(work,'d')}),/host/);
 // 5. no newer release
 c=R.createChecker({current:'9.0.0',fetcher:fetcher(release(null))});
 await assert.rejects(c.saveInstaller({dir:path.join(work,'e')}),/No newer/);

 // lastResult: each final state is reported once, newest first; in-progress waits; stale in-progress counts as interrupted
 const root=path.join(work,'updates');fs.mkdirSync(root);let n=0;
 function attempt(status,to='2.2.13',age=0){const d=path.join(root,crypto.randomUUID());fs.mkdirSync(d);fs.writeFileSync(path.join(d,'plan.json'),JSON.stringify({to}));const f=path.join(d,'status.txt');fs.writeFileSync(f,status);const t=new Date(Date.now()-age-(++n)*10);fs.utimesSync(f,t,t);return d;}
 assert.equal(U.lastResult(path.join(work,'missing'),'2.2.12'),null);
 attempt('rolled-back: Updated app did not finish startup');
 r=U.lastResult(root,'2.2.12');assert.deepEqual([r.kind,r.to,r.detail],['failed','2.2.13','Updated app did not finish startup']);
 assert.equal(U.lastResult(root,'2.2.12'),null,'reported only once');
 attempt('starting');r=U.lastResult(root,'2.2.13');assert.equal(r.kind,'updated','new version running while the script finishes');
 attempt('complete');assert.equal(U.lastResult(root,'2.2.13').kind,'updated');
 attempt('recovery-needed: Access denied');assert.equal(U.lastResult(root,'2.2.12').kind,'broken');
 attempt('not-installed: Installed files changed. Use the full installer');assert.equal(U.lastResult(root,'2.2.12').kind,'failed');
 attempt('applying');assert.equal(U.lastResult(root,'2.2.12'),null,'still running');
 const stale=attempt('applying','2.2.13',10*60000);
 for(const d of fs.readdirSync(root))fs.rmSync(path.join(root,d,'reported'),{force:true});
 for(const d of fs.readdirSync(root))if(path.join(root,d)!==stale)fs.writeFileSync(path.join(root,d,'reported'),'');
 r=U.lastResult(root,'2.2.12');assert.equal(r.kind,'failed');assert.match(r.detail,/interrupted/);

 // UI: installer started vs browser fallback, and the update-result dialog
 const nodes={};class E{constructor(t){this.tag=t;this.style={};this.children=[];}set id(v){this._id=v;nodes[v]=this;}get id(){return this._id;}append(...e){this.children.push(...e);}after(){}setAttribute(){}querySelector(){return new E('h');}showModal(){this.open=true;}close(){this.open=false;}}
 const s=new E('dialog');s.id='settings';let started=true;
 const ctx={document:{body:new E('body'),getElementById:id=>nodes[id],createElement:t=>new E(t),querySelector:()=>null},window:{gta:{testMode:false,run:async op=>{
  if(op==='lastUpdateResult')return {ok:true,data:{kind:'failed',to:'2.2.13',current:'2.2.12',detail:'Updated app did not finish startup'}};
  if(op==='downloadReleaseUpdate')return {ok:true,data:started?{installerStarted:true}:{opened:true}};
  return {ok:true,data:{available:true,smallUpdate:null,current:'2.2.12',version:'2.2.13',notes:'n',downloadUrl:'x'}};}}},setTimeout(){},setInterval(){},clearInterval(){}};
 vm.runInNewContext(fs.readFileSync('app/release-updates-ui.js','utf8'),ctx);await new Promise(r=>setImmediate(r));
 assert(nodes.updateResult.open);assert.match(nodes.updateResult.children[0].textContent,/did not install .*Updated app did not finish startup.*still on 2\.2\.12/);
 await nodes.checkForUpdates.onclick();await nodes.downloadReleaseUpdate.onclick();assert.match(nodes.updateCheckStatus.textContent,/installer is opening/);
 started=false;await nodes.downloadFullInstaller.onclick();assert.match(nodes.updateCheckStatus.textContent,/opened in your browser/);
 console.log('Update fixes passed: installer download (checksum, size, host, no update), last-update reporting (all states, once only, interrupted), UI messages.');
})().catch(e=>{console.error(e);process.exitCode=1;});
