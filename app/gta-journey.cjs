const {ConsoleTransfer}=require('./console-transfer.cjs');
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const runner='import sys,runpy;root,module,*args=sys.argv[1:];sys.path.insert(0,root);sys.argv=[module,*args];runpy.run_module(module,run_name="__main__")';
const GTA_TITLES=new Set(['PPSA01547','PPSA38500']);
function gtaEntries(entries,userId){
 const matches=entries.filter(e=>e.kind==='save'&&String(e.owner).toLowerCase()===userId.toLowerCase()&&GTA_TITLES.has(e.title));
 if(!matches.length)throw Error('No GTA VI save was found for this user. Pick the user who actually played the game.');
 if(matches.length!==1)throw Error('More than one GTA VI edition was found. Open GarlicTransfer to choose the correct edition; I am not guessing with your saves.');
 return matches[0];
}
class GtaJourney extends ConsoleTransfer{
 async users(hostId){const i=this.installed();this.config(i);const console=this.consoles.find(x=>x.hostId===hostId);if(!console)throw Error('Find and select your PS5 first.');const {existingPairingPrefix}=this.requireModule(path.join(i.asar,'electron/pairing_store.cjs'));if(!existingPairingPrefix(i.profile,{hostId:console.hostId,systemVersion:console.firmware}))throw Error('Pair this console in GarlicTransfer first, browse its saves once, then close GarlicTransfer and click Find my PS5 again.');return super.users(hostId);}
 async download({hostId,userId,acknowledged},sessionKey){
  if(!acknowledged)throw Error('Pick the console and user, then click Get my GTA VI save.');
  if(this.active)throw Error('One thing at a time, champ. A console transfer is already running.');
  const i=this.installed(),c=this.config(i),console=await this.currentConsole(hostId);
  const {users}=await this.users(hostId),user=users.find(x=>x.id===userId);
  if(!user)throw Error('Pick a console user. I am not playing account roulette.');
  if(c.useRemoteOracle==='false')throw Error('Set up volunteer-worker mode in GarlicTransfer first.');
  if(this.processRunning())throw Error('Close GarlicTransfer first. Two apps fighting over transfer ports is not teamwork.');
  this.key=String(sessionKey||c.workerKey||'').trim();if(!this.key)throw Error('Add your own GarlicSaves key in Settings first.');
  const {existingPairingPrefix}=this.requireModule(path.join(i.asar,'electron/pairing_store.cjs'));
  const prefix=existingPairingPrefix(i.profile,{hostId:console.hostId,systemVersion:console.firmware});
  if(!prefix)throw Error('Pair this console in GarlicTransfer once, then come back here.');
  const job=path.join(this.root,crypto.randomUUID());fs.mkdirSync(job,{recursive:true});
  const copied=path.join(job,'pairing-prefix.bin');fs.copyFileSync(prefix,copied);
  const session={kind:'download',job,output:path.join(job,'download'),console,user,child:null,relay:null,selected:null,downloaded:false,chain:Promise.resolve()};
  this.registerSecret(this.key);this.active=session;this.state={direction:'download',status:'starting',message:'Getting your GTA VI save…',logs:[]};this.update('starting','Running GarlicTransfer download backend…');
  try{
   const {startRemoteOracle}=this.requireModule(path.join(i.asar,'electron/remote_oracle.cjs'));
   session.relay=await startRemoteOracle({serverUrl:c.serverUrl||'https://garlicsaves.com',workerKey:this.key,onLog:line=>this.log(line)});
   if(this.active!==session){this.stopRelay(i,session);return this.snapshot();}
   session.child=this.spawn(i.python,['-u','-c',runner,i.resources,'poc.dt_backend','download','-'],{cwd:job,windowsHide:true,env:{...process.env,PYTHONPATH:i.resources}});
   session.child.stdin.write(JSON.stringify({clientHost:console.host,hostId:console.hostId,systemVersion:console.firmware,
    interface:c.interface||'',hardware:Number(c.hardware)||0,preferIpv6:c.preferIpv6==='true',output:session.output,
    approvalPrefixPath:copied,oracleHost:'127.0.0.1',oraclePort:session.relay.port,waitForSelection:true})+'\n');
   let buffer='';session.child.stdout.on('data',b=>{buffer+=b;while(buffer.includes('\n')){const n=buffer.indexOf('\n'),line=buffer.slice(0,n);buffer=buffer.slice(n+1);
    session.chain=session.chain.then(async()=>{if(this.active!==session)return;let event;try{event=JSON.parse(line);}catch{this.log(line);return;}await this.downloadEvent(i,session,event);}).catch(e=>this.complete(i,session,false,e.message));
   }});
   session.child.stderr.on('data',b=>this.log(String(b)));session.child.on('error',e=>this.complete(i,session,false,e.message));
   session.child.on('close',()=>{session.chain=session.chain.then(()=>{if(this.active===session)this.complete(i,session,false,'The console download stopped before finishing. Your existing files are unchanged.');});});
   this.update('running','Follow the PS5 prompts. I will select only this user’s GTA VI save and open it here.');
  }catch(e){this.complete(i,session,false,e.message);throw e;}
  return this.snapshot();
 }
 async downloadEvent(i,s,event){
  this.auditLog(JSON.stringify({event:event.type,step:event.step,message:event.message}));
  if(event.type==='powerRequired'){this.state.prompt={kind:'download-power',message:'Briefly press the PS5’s physical power button for about 1 second, then release when it beeps. Do not keep holding for a second beep. Only do this now because the download backend requested it.'};this.update('running',this.state.prompt.message);return;}
  if(event.type==='status'&&Number(event.step)>=3)this.state.prompt=null;

  if(event.type==='entries'&&!s.selected){
   const {resolveMetadata}=this.requireModule(path.join(i.asar,'electron/download_layout.cjs'));
   const {users}=await this.helper(i,{op:'users',metadata:resolveMetadata('',s.output)});
   if(users.find(u=>u.id===s.user.id)?.account!==s.user.account)throw Error('The live console account differs from the selected profile. Browse it again in GarlicTransfer.');
   s.selected=gtaEntries(event.entries||[],s.user.id);
  }else if(event.type==='ready'&&!s.requested){
   if(!s.selected)throw Error('The console did not provide a GTA VI save to download.');
   s.requested=true;s.child.stdin.write(JSON.stringify({entryIds:[s.selected.id]})+'\n');
   this.update('running','Found GTA VI. Downloading all its save files for the selected user…');
  }else if(event.type==='downloaded'){
   if(!s.requested||!event.entryIds?.includes(s.selected.id))throw Error('The downloaded save does not match the selected GTA VI entry.');
   s.downloaded=true;await this.importDownloaded(i,s);s.child.stdin.write(JSON.stringify({action:'finish'})+'\n');
   this.update('running','Save imported; decryption is running. GarlicTransfer is disconnecting the PS5. Editing unlocks when decryption finishes; do not start another console transfer yet.');
  }else if(event.type==='done'){
   if(!s.downloaded)throw Error('No complete GTA VI download was received.');
   await this.importDownloaded(i,s);
   this.complete(i,s,true,'GTA VI is imported. Decrypting it automatically; editing unlocks when it is ready.');
  }else if(event.type==='error'){const detail=event.message||event.error||'GarlicTransfer download failed';this.log(detail);throw Error(/FileNotFoundError/.test(detail)?'The download could not write a local save file. Your PS5 save is unchanged. Open Detailed troubleshooting for the full error; do not use this incomplete download.':detail);}
  else if(event.message)this.update('running',event.message);
 }
 async importDownloaded(i,s){
  if(s.imported)return;
   const archive=path.join(s.job,'GTA-VI-'+s.selected.title+'.zip');
   await this.run(i,['-c',runner,i.resources,'poc.dt_export_zip','export','--library',s.output,'--entry-id',String(s.selected.id),'--out',archive]);
   const view=await this.engine.open(archive),raw=this.engine.get(view.id);
   raw.consoleSource={hostId:s.console.hostId,userId:s.user.id,account:s.user.account,titleId:s.selected.title,name:s.user.name};this.engine.save(raw);
   s.imported=true;this.state.importedId=view.id;this.update('running','Download complete. Uploading the encrypted package to GarlicSaves for decryption…');
   try{await this.engine.submit(view.id,'decrypt',null,this.key);}catch(e){throw Error('The encrypted save is safely imported, but decryption failed: '+e.message);}

 }
 async returnSave(id,key){
  const s=this.engine.get(id),source=s.consoleSource;
  if(!source)throw Error('This file was not downloaded through Twist It. Use the manual console review below.');
  if(this.engine.busy(s))return {pending:true,session:this.engine.view(s)};
  if(!s.summary.encrypted_containers){
   if(!key)key=this.config().workerKey;
   if(!key)throw Error('Add your own GarlicSaves key in Settings first.');
   const session=await this.engine.submit(id,'encrypt',source.account,key);
   return {pending:true,session};
  }
  await this.discover();
  const plan=await this.prepare({id,hostId:source.hostId,userId:source.userId,titleId:source.titleId});
  return {plan,session:this.engine.view(s)};
 }
}
module.exports={GtaJourney,gtaEntries};
