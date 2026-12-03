'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),{Engine}=require('../app/engine.cjs'),fixture=require('../build/inventory-tools-fixture.json');
const python=path.join(ROOT,'build/tooling/python/python.exe');
const backend=q=>new Promise((resolve,reject)=>{const p=cp.spawn(python,[path.join(ROOT,'app/backend.py')],{windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.on('error',reject);p.on('close',()=>{try{const r=JSON.parse(out);r.ok?resolve(r.data):reject(Error(r.error));}catch{reject(Error(err||out.slice(0,200)))}});p.stdin.end(JSON.stringify(q));});
(async()=>{
 const e=new Engine(fs.mkdtempSync(path.join(ROOT,'build/tools-engine-')));e.backend=backend;const opened=await e.open(fixture.zip),s=e.get(opened.id),original=s.current;
 const q={kind:'toolitems',character:'jason',toolKeys:['screwdriver'],acknowledged:true,revision:opened.revision};
 await assert.rejects(()=>e.portSet(s.id,fixture.member,{...q,acknowledged:false}),/acknowledge/);
 await assert.rejects(()=>e.portSet(s.id,fixture.member,{...q,revision:q.revision+1}),/changed/);
 const done=await e.portSet(s.id,fixture.member,q);assert.equal(done.history.length,1);assert.equal(done.revision,q.revision+1);
 const r=await e.portRead(s.id,fixture.member,'toolitems');assert(r.characters[1].tools.find(t=>t.key==='screwdriver').owned);assert(!r.characters[0].tools.find(t=>t.key==='screwdriver').owned);
 await e.undo(s.id);assert.equal(s.current,original);assert.deepEqual(fs.readFileSync(s.current),fs.readFileSync(original));
 const rev=s.revision,current=s.current;e.backend=async request=>{const result=await backend(request);if(request.op==='inspect')s.revision++;return result;};
 await assert.rejects(()=>e.portSet(s.id,fixture.member,{...q,revision:rev}),/changed/);assert.equal(s.current,current);assert.equal(s.history.length,0);
 const report={oneUndo:true,selectedCharacterOnly:true,acknowledgementRequired:true,staleEntryRefused:true,finalInspectionRaceRefused:true,originalRestoredExactly:true,networkJobs:0};fs.writeFileSync(path.join(ROOT,'build/inventory-tools-engine-report.json'),JSON.stringify(report,null,2));console.log(report);
})().catch(e=>{console.error(e);process.exitCode=1;});
