'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),{Engine}=require('../app/engine.cjs');
const fixture=process.argv[2],member=process.argv[3];
const python=path.join(ROOT,'build/tooling/python/python.exe');
const backend=q=>new Promise((resolve,reject)=>{const p=cp.spawn(python,[path.join(ROOT,'app/backend.py')],{windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.on('error',reject);p.on('close',()=>{try{const r=JSON.parse(out);r.ok?resolve(r.data):reject(Error(r.error));}catch{reject(Error(err||out.slice(0,200)))}});p.stdin.end(JSON.stringify(q));});
(async()=>{
 const e=new Engine(fs.mkdtempSync(path.join(ROOT,'build/car-batch-')));e.backend=backend;
 const opened=await e.open(fixture),s=e.get(opened.id),original=s.current;
 const care=await e.portRead(s.id,member,'carcare');const actions=[];
 for(const c of care.vehicles){for(const [upgrade,u] of Object.entries(c.upgrades))if(u.canAdd&&actions.length<3)actions.push({kind:'upgrade',row:c.row,modelId:c.modelId,upgrade});}
 assert.equal(actions.length,3,'fixture needs three available upgrades');
 const q={kind:'carebatch',actions,acknowledged:true,revision:s.revision};
 await assert.rejects(()=>e.portSet(s.id,member,{...q,acknowledged:false}),/acknowledge/);
 await assert.rejects(()=>e.portSet(s.id,member,{...q,revision:q.revision+1}),/changed/);
 await assert.rejects(()=>e.portSet(s.id,member,{...q,actions:[actions[0],actions[0]]}),/Duplicate/);
 assert.equal(s.current,original);assert.equal(s.history.length,0);
 const result=await e.portSet(s.id,member,q);assert.equal(result.history.length,1);assert.equal(result.revision,q.revision+1);
 const after=await e.portRead(s.id,member,'carcare');
 for(const a of actions)assert(after.vehicles[a.row].upgrades[a.upgrade].installed);
 await e.undo(s.id);assert.equal(s.current,original);assert.deepEqual(fs.readFileSync(s.current),fs.readFileSync(original));
 console.log('Vehicle batch: three upgrades, one revision/Undo, duplicate/ack/stale refusals and exact Undo passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
