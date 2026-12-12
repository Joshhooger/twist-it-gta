'use strict';
// Fake service only: all containers in one job, result validation and recovery.
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),assert=require('assert');
const {Engine}=require('../app/engine.cjs'),{pack}=require('../app/service/archive.cjs');
const names=Array.from({length:7},(_,i)=>'sdimg_SAVEDATASARC'+String(i).padStart(4,'0'));
const input=pack(names.flatMap(n=>[{name:n+'/SARC'+n.slice(-4),data:Buffer.from('synthetic gameplay '+n)},{name:n+'/sce_sys/param.sfo',data:Buffer.from('synthetic metadata '+n)}]));
const summary={files:14,saves:names.map(n=>({member:n+'/SARC'+n.slice(-4)})),accounts:names.map(n=>({SAVEDATA_DIRECTORY:n.slice(6)})),encrypted_containers:0};
async function scenario(kind){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'twist-encrypt-test-'));let submissions=0,checks=0;const calls=[];
 const encrypted={files:7,saves:[],accounts:[],encrypted_containers:7,encrypted_names:[...names],encrypted_sizes:Object.fromEntries(names.map(n=>[n,196608]))};
 if(kind==='missing'){encrypted.encrypted_names.pop();encrypted.encrypted_containers--;}
 if(kind==='size')encrypted.encrypted_sizes[names[6]]=65536;
 const client={submit:async q=>{submissions++;assert.equal(q.operation,'encrypt');assert.deepEqual(q.bytes,input);assert.equal(q.name,'Twist-It-GTA.zip');if(kind==='rate'){const e=Error('Rate limited');e.status=429;throw e;}if(kind==='uncertain')throw Error('Connection interrupted');return crypto.randomUUID();},status:async()=>{checks++;return {status:'done'};},result:async()=>Buffer.from('PKsynthetic-result')};
 function make(){const e=new Engine(root,{clientFactory:()=>client});e.out=()=>path.join(root,crypto.randomUUID()+'.zip');e.backend=async q=>{calls.push(q.op);if(q.op==='inspect')return fs.readFileSync(q.input).equals(input)?summary:encrypted;if(q.op==='prepare_encryption')return {changed:false,allocation:{checked:names.map(container=>({container,image_bytes:196608}))}};throw Error('Unexpected backend operation '+q.op);};return e;}
 let e=make();const id=crypto.randomUUID(),dir=path.join(root,id);fs.mkdirSync(dir);const file=path.join(dir,'original.zip');fs.writeFileSync(file,input);const s={id,dir,name:'save.zip',original:file,originalHash:crypto.createHash('sha256').update(input).digest('hex'),current:file,revision:0,history:[],jobs:[],summary};e.sessions.set(id,s);e.save(s);
 try{
  if(['rate','uncertain'].includes(kind)){
   await assert.rejects(()=>e.submit(id,'encrypt','1111222233334444','fake'));
   assert.equal(submissions,1);assert.equal(s.jobs[0].status,kind==='rate'?'failed':'submission-uncertain');assert.equal(s.current,file);return;
  }
  await e.submit(id,'encrypt','1111222233334444','fake');const j=s.jobs[0];assert(!j.parts);assert.equal(submissions,1);assert(!('parts' in e.view(s).jobs[0]));
  e=make();await e.pollService(id,j.id,'fake');const loaded=e.get(id);
  assert.equal(submissions,1);assert.equal(checks,1);assert(!calls.includes('split_containers'));
  if(kind==='ok'){assert.equal(loaded.jobs[0].status,'done');assert.equal(loaded.history.length,1);assert.equal(loaded.summary.encrypted_containers,7);}
  else{assert.equal(loaded.jobs[0].status,'rejected');assert.equal(loaded.current,file);assert.equal(loaded.history.length,0);}
  assert(fs.readFileSync(file).equals(input));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
async function chunkedUpload(){
 const {Htos}=require('../app/service/htos.cjs'),routes=[];const upload=crypto.randomUUID(),job=crypto.randomUUID();
 const client=new Htos({key:'fake',fetcher:async(url,opts)=>{const route=new URL(url).pathname;routes.push(route);if(route==='/api/v1/jobs'){assert.equal(opts.body.get('operation'),'encrypt');assert.deepEqual(JSON.parse(opts.body.get('upload_ids')),[upload]);}return new Response(JSON.stringify(route.endsWith('/init')?{upload_id:upload}:route==='/api/v1/jobs'?{job_id:job}:{}),{status:200});}});
 const bytes=Buffer.alloc(11*1024*1024);bytes.write('PK');assert.equal(await client.submit({operation:'encrypt',bytes,platform:'ps5',account:'1111222233334444'}),job);
 assert.equal(routes.filter(r=>r==='/api/v1/jobs').length,1);assert.equal(routes.filter(r=>r.includes('/chunk/')).length,2);
}
(async()=>{await chunkedUpload();for(const kind of ['ok','missing','size','rate','uncertain'])await scenario(kind);console.log('PASS: seven-container ZIP uses one encryption job; restart, missing result, allocation mismatch, rate limit and uncertain submission protections; no network');})().catch(e=>{console.error(e);process.exitCode=1;});
