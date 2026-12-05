'use strict';
const crypto=require('crypto'),fs=require('fs');
const terminal=j=>['done','failed','rejected','abandoned'].includes(j.status);

// Durable parent operation: child job IDs and target are saved, never the service key.
function installCloudRepair(Engine){
 Engine.prototype.repairCloud=async function(id,{account,revision},key){
  const s=this.get(id);
  if(this.busy(s))throw Error('A job is already running. Keep checking that job.');
  if(s.revision!==revision)throw Error('The save changed; review the selected file again.');
  if(!/^(?!0{16}$)[0-9a-f]{16}$/i.test(account||''))throw Error('Choose the receiving player first.');
  if(!key)throw Error('Sign in to GarlicSaves first.');
  if(!s.current.endsWith('.zip')||!s.summary.encrypted_containers&&!s.summary.saves.length)throw Error('Open a complete save ZIP first.');
  const j={id:'repair-'+crypto.randomUUID(),operation:'cloudrepair',account:account.toLowerCase(),
   phase:s.summary.encrypted_containers?'decrypting':'encrypting',status:'processing',
   input:s.current,inputHash:crypto.createHash('sha256').update(fs.readFileSync(s.current)).digest('hex'),
   historyStart:s.history.length,started:new Date().toISOString()};
  s.jobs.push(j);this.save(s);return this.pollCloudRepair(id,j.id,key);
 };
 Engine.prototype.pollCloudRepair=function(id,jobId,key){
  this.cloudRepairPolls ||= new Map();const token=id+':'+jobId;
  if(this.cloudRepairPolls.has(token))return this.cloudRepairPolls.get(token);
  const work=this.runCloudRepair(id,jobId,key).finally(()=>this.cloudRepairPolls.delete(token));
  this.cloudRepairPolls.set(token,work);return work;
 };
 Engine.prototype.runCloudRepair=async function(id,jobId,key){
  const s=this.get(id),parent=s.jobs.find(j=>j.id===jobId&&j.operation==='cloudrepair');
  if(!parent)throw Error('Cloud repair job not found.');
  if(terminal(parent))return this.view(s);
  for(let step=0;step<3;step++){
   const operation=parent.phase==='decrypting'?'decrypt':'encrypt';
   let child=s.jobs.findLast(j=>j.parentRepairId===parent.id&&j.operation===operation);
   if(!child){
    try{await this.submit(id,operation,operation==='decrypt'?null:parent.account,key,{parentRepairId:parent.id});}
    catch(e){
     child=s.jobs.findLast(j=>j.parentRepairId===parent.id&&j.operation===operation);
     parent.status=child&&!terminal(child)?child.status:'failed';parent.error=e.message;this.save(s);throw e;
    }
    return this.view(s);
   }
   if(!terminal(child)){
    if(!child.id){parent.status='submission-uncertain';parent.error='A service request may already exist. Do not start another repair; export troubleshooting logs.';this.save(s);return this.view(s);}
    await this.pollService(id,child.id,key);
   }
   parent.progress=child.progress;parent.lastChecked=child.lastChecked;
   if(!terminal(child)){parent.status=child.status;this.save(s);return this.view(s);}
   if(child.status!=='done'||!child.output){parent.status=child.status==='abandoned'?'abandoned':'failed';parent.error=child.error||'A repair step stopped; your original is retained.';this.save(s);return this.view(s);}
   if(child.output!==s.current){parent.status='failed';parent.error='The save changed during repair; the result was retained separately.';this.save(s);return this.view(s);}
   if(parent.phase==='decrypting'){parent.phase='encrypting';parent.status='processing';delete parent.error;this.save(s);continue;}
   parent.phase='complete';parent.status='done';parent.output=child.output;parent.resultHash=child.resultHash;
   s.history.splice(parent.historyStart,s.history.length-parent.historyStart,{file:parent.input,label:'Fixed cloud save for selected player',time:new Date().toISOString()});
   this.save(s);return this.view(s);
  }
  throw Error('Unexpected cloud repair state.');
 };
 const stop=Engine.prototype.stopWaiting;
 Engine.prototype.stopWaiting=function(id,token){
  const s=this.get(id),p=s.jobs.findLast(j=>(j.localId||j.id||j.started)===token);
  if(p?.operation==='cloudrepair'&&!terminal(p)){
   const children=s.jobs.filter(j=>j.parentRepairId===p.id&&!terminal(j));
   if(children.some(j=>this.submitting.has(j)))throw Error('The upload is still being sent. Wait for it to return before stopping.');
   for(const j of children)stop.call(this,id,j.localId||j.id||j.started);
  }
  return stop.call(this,id,token);
 };
}
module.exports={installCloudRepair};
