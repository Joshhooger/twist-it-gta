'use strict';
// Offline fake-service integration. ALLOCATION_FIXTURE points to a private decoded package.
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),{Engine}=require('../app/engine.cjs'),{unpack,pack}=require('../app/service/archive.cjs');
const fixture=process.env.ALLOCATION_FIXTURE;if(!fixture)throw Error('Set ALLOCATION_FIXTURE');
const backend=q=>new Promise((resolve,reject)=>{const p=cp.spawn(path.join(ROOT,'build/tooling/python/python.exe'),[path.join(ROOT,'app/backend.py')],{windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.on('error',reject);p.on('close',()=>{try{const r=JSON.parse(out);r.ok?resolve(r.data):reject(Error(r.error));}catch{reject(Error(err||out.slice(0,100)))}});p.stdin.end(JSON.stringify(q));});
function numbers(b){const kt=b.readUInt32LE(8),dt=b.readUInt32LE(12),out={};for(let i=0;i<b.readUInt32LE(16);i++){const p=20+16*i,k=kt+b.readUInt16LE(p),n=b.toString('ascii',k,b.indexOf(0,k)),len=b.readUInt32LE(p+4),at=dt+b.readUInt32LE(p+12);if(['SAVEDATA_BLOCKS','SYSTEM_BLOCKS'].includes(n))out[n]=Number(len===8?b.readBigUInt64LE(at):b.readUInt32LE(at));}return out;}
(async()=>{
 let submitted=0;const jobNames=new Map();
 const client={submit:async q=>{const files=unpack(q.bytes),sfo=files.find(f=>f.name.endsWith('/sce_sys/param.sfo')),meta=JSON.parse(files.find(f=>f.name.endsWith('/chives.json')).data);const n=numbers(sfo.data);assert.equal((n.SAVEDATA_BLOCKS+n.SYSTEM_BLOCKS)*65536,meta.original_image_size_bytes);submitted++;const id=crypto.randomUUID();jobNames.set(id,meta.encrypted_name);return id;},status:async()=>({status:'done'}),result:async id=>{const wrongSize=Buffer.alloc(65536);wrongSize.writeUInt32LE(2);return pack([{name:jobNames.get(id),data:wrongSize}]);}};
 const e=new Engine(fs.mkdtempSync(path.join(ROOT,'build/allocation-engine-')),{clientFactory:()=>client});
 e.backend=async q=>{if(q.op==='prepare_encryption'){const s=[...e.sessions.values()][0];assert(e.busy(s));assert.throws(()=>e.editable(s,s.summary.saves[0].member),/Wait/);}return backend(q);};
 const opened=await e.open(fixture),s=e.get(opened.id),original=s.current,originalBytes=fs.readFileSync(original);
 await e.submit(s.id,'encrypt','1111111111111111','fake-offline-key');
 assert.equal(submitted,8);assert.equal(s.history.length,1);assert.equal(s.history[0].label,'Repaired PS5 save allocation');
 const before=new Map(unpack(originalBytes).filter(f=>f.data.subarray(0,4).toString()==='JSAV').map(f=>[f.name,f.data]));
 const staged=new Map(unpack(fs.readFileSync(s.current)).map(f=>[f.name,f.data]));for(const [n,b] of before)assert.deepEqual(staged.get(n),b);
 const stagedCurrent=s.current;await e.poll(s.id,s.jobs[0].id,'fake-offline-key');assert.equal(s.jobs[0].status,'rejected');assert.equal(s.current,stagedCurrent);assert.match(s.jobs[0].error,/unexpected image sizes/);
 await e.undo(s.id);assert.equal(s.current,original);assert.deepEqual(fs.readFileSync(s.current),originalBytes);
 // A revision race during final inspection must stop before any service submission/history commit.
 let racedSubmissions=0,prepared=false;const race=new Engine(fs.mkdtempSync(path.join(ROOT,'build/allocation-race-')),{clientFactory:()=>({submit:async()=>{racedSubmissions++;return crypto.randomUUID();}})});
 race.backend=backend;const o=await race.open(fixture),rs=race.get(o.id),rc=rs.current;
 race.backend=async q=>{const r=await backend(q);if(q.op==='prepare_encryption')prepared=true;else if(prepared&&q.op==='inspect')rs.revision++;return r;};
 await assert.rejects(()=>race.submit(rs.id,'encrypt','1111111111111111','fake-offline-key'),/changed/);
 assert.equal(racedSubmissions,0);assert.equal(rs.current,rc);assert.equal(rs.history.length,0);assert(!race.busy(rs));
 const report={beforeEveryUpload:true,containersChecked:submitted,oneUndoRestoresOriginal:true,gameplayUnchanged:true,preparationBlocksConcurrentEdits:true,finalRevisionRaceRefused:true,unexpectedReturnedImageSizesRejected:true,networkJobs:0};fs.writeFileSync(path.join(ROOT,'build/inventory-allocation-engine-report.json'),JSON.stringify(report,null,2));console.log(report);
})().catch(e=>{console.error(e);process.exitCode=1;});
