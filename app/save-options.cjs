'use strict';
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
function worker(q){return new Promise((resolve,reject)=>{
 const bundled=require('./garlic-bundled.cjs').backend();
 const python=bundled?.python||path.join(__dirname,'python/python.exe');
 const folder=process.resourcesPath&&fs.existsSync(path.join(process.resourcesPath,'save-options/twist_worker.py'))?path.join(process.resourcesPath,'save-options'):path.join(__dirname,'vendor/save-garage');
 const child=spawn(python,['-B',path.join(folder,'twist_worker.py')],{windowsHide:true,cwd:folder});let out='',err='',settled=false;
 const fail=e=>{if(!settled){settled=true;clearTimeout(timer);reject(e);}};
 const timer=setTimeout(()=>{child.kill();fail(Error('The local save check took too long. Nothing was applied.'));},90000);
 child.on('error',fail);child.stdout.on('data',b=>{out+=b;if(out.length>90e6){child.kill();fail(Error('Save response is too large'));}});child.stderr.on('data',b=>{if(err.length<2000)err+=b;});child.on('close',()=>{if(settled)return;clearTimeout(timer);try{const r=JSON.parse(out);if(!r.ok)throw Error(r.error);settled=true;resolve(r.data);}catch(e){fail(Error(e.message||err||'Local save check failed'));}});child.stdin.on('error',fail);child.stdin.end(JSON.stringify(q));
 });}
function install(engine){
 engine.saveOptions=async function(id,member,area,key){const s=this.get(id);this.viewable(s,member);const revision=s.revision,input=s.current,r=await this.backend({op:'read',input,member});const data=require('./reference-names.cjs').enrichOptions(await worker({op:'read',area,key,data:r.data}),area);if(s.revision!==revision||s.current!==input)throw Error('The save changed. Refresh this section.');return {data,revision};};
 engine.applySaveOptions=async function(id,member,area,q){const s=this.get(id);this.editable(s,member);const input=s.current,revision=s.revision;const guard=()=>{if(q.revision!==s.revision||revision!==s.revision||input!==s.current)throw Error('The save changed. Refresh this section.');};guard();const before=await this.backend({op:'read',input,member});guard();const result=await worker({op:'apply',area,choice:q.choice,data:before.data});guard();if(result.before!==before.sha256)throw Error('Save input check failed');const output=this.out(s),r=await this.backend({op:'replace_bytes',input,member,data:result.data,output});guard();return {...await this.commit(s,output,q.label||'Applied save options',r,guard),report:result.report};};
}
module.exports={install,worker};
