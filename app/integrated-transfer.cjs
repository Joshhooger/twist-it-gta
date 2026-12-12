'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {GtaJourney}=require('./gta-journey.cjs'),bundled=require('./garlic-bundled.cjs');
const runner='import sys,runpy;root,module,*args=sys.argv[1:];sys.path.insert(0,root);sys.argv=[module,*args];runpy.run_module(module,run_name="__main__")';
class IntegratedTransfer extends GtaJourney{
 constructor(options){super(options);this.bundledProfile=new bundled.Profile({root:path.join(options.root,'garlic-profile'),appData:options.appData,documents:options.documents});}
 installed(){const i=bundled.backend();if(!i)return super.installed();return {...i,profile:this.bundledProfile.root};}
 savedSettings(i=this.installed()){return i.bundled?this.bundledProfile.read():require('./garlic-settings.cjs').readOwnSettings({appData:this.appData,documents:this.documents,resources:i.resources,profileName:i.profileName});}
 config(i=this.installed()){
  if(!i.bundled)return super.config(i);
  const saved=this.savedSettings(i);i.profile=saved.profile;if(!saved.key)throw Error('Sign in with GarlicSaves first. Your key is saved automatically.');this.registerSecret(saved.key);return saved.values;
 }
 async users(hostId){
  const i=this.installed();if(!i.bundled)return super.users(hostId);
  const c=this.config(i),console=this.consoles.find(x=>x.hostId===hostId);if(!console)throw Error('Find and select your PS5 first.');
  const {existingPairingPrefix}=this.requireModule(path.join(i.asar,'electron/pairing_store.cjs'));
  if(!existingPairingPrefix(i.profile,{hostId:console.hostId,systemVersion:console.firmware}))return {users:[],setupRequired:'pair',message:'Pair this PS5 first, then load its players.'};
  const {resolveMetadata}=this.requireModule(path.join(i.asar,'electron/download_layout.cjs'));
  let metadata;try{metadata=require('./console-user-metadata.cjs').resolveUserMetadata(c.output,hostId,resolveMetadata);}catch(e){if(e.message.startsWith('No saved players'))return {users:[],setupRequired:'players',message:'This PS5 is paired. Click Load PS5 players to read its player names.'};throw e;}
  const result=await this.helper(i,{op:'users',metadata});
  if(!result.users?.length)throw Error('PS5 metadata loaded, but no player has a usable PSN account ID. Sign in on the PS5 with the player you want, then load players again.');
  return {...result,metadata};
 }
 pairingStatus(hostId){
  if(!hostId)return {state:'choose',paired:false,message:'Choose your PS5 to check pairing.'};
  const console=this.consoles.find(c=>c.hostId===hostId);if(!console)return {state:'unknown',paired:false,message:'Find your PS5 to check its saved pairing.'};
  const i=this.installed(),saved=this.savedSettings(i);i.profile=saved.profile||i.profile;
  const {existingPairingPrefix}=this.requireModule(path.join(i.asar,'electron/pairing_store.cjs'));
  const paired=!!existingPairingPrefix(i.profile,{hostId:console.hostId,systemVersion:console.firmware});
  let playersLoaded=false;
  if(paired){const {resolveMetadata}=this.requireModule(path.join(i.asar,'electron/download_layout.cjs'));try{require('./console-user-metadata.cjs').resolveUserMetadata(saved.values.output,hostId,resolveMetadata);playersLoaded=true;}catch(e){if(!e.message.startsWith('No saved players'))throw e;}}
  return {state:paired?'paired':'unpaired',paired,playersLoaded,hostId,console:console.name||'Selected PS5',message:paired?'Paired':'Not paired',detail:paired?(playersLoaded?'Saved pairing and players are ready. Nothing has been transferred.':'Saved pairing is ready. Load PS5 players next.'):'Pair this PS5 before loading its players.'};
 }
 async setupConsole(hostId,kind){
  if(!['pair','players'].includes(kind))throw Error('Unknown setup step');if(this.active)throw Error('Finish the current console operation first.');
  if(this.processRunning())throw Error('Close GarlicTransfer before using the built-in transfer.');
  const i=this.installed();if(!i.bundled)throw Error('This build does not include the transfer backend.');
  const c=this.config(i),console=await this.currentConsole(hostId);
  const {pairingPrefixPath,existingPairingPrefix}=this.requireModule(path.join(i.asar,'electron/pairing_store.cjs'));
  const identity={hostId:console.hostId,systemVersion:console.firmware},prefix=pairingPrefixPath(i.profile,identity);
  if(kind==='players'&&!existingPairingPrefix(i.profile,identity))throw Error('Pair this PS5 first.');
  if(kind==='pair'&&existingPairingPrefix(i.profile,identity))return {status:'done',message:'This PS5 is already paired. Choose Load PS5 players next.'};
  const job=path.join(this.root,crypto.randomUUID());fs.mkdirSync(job,{recursive:true});
  const session={kind:'setup',step:kind,job,console,child:null,relay:null,chain:Promise.resolve(),completed:false};this.active=session;this.key=c.workerKey;this.registerSecret(this.key);
  this.state={direction:'setup',status:'starting',logs:[],prompt:null};
  this.update('starting',kind==='pair'?'On PS5: Settings → System → System Software → Data Transfer. Select GarlicTransfer Pairing. No save files are transferred during pairing.':'Reading your PS5 players. Follow the PS5 prompt only when requested.');
  try{
   const {startRemoteOracle}=this.requireModule(path.join(i.asar,'electron/remote_oracle.cjs'));
   session.relay=await startRemoteOracle({serverUrl:c.serverUrl,workerKey:this.key,onLog:line=>{if(this.active===session)this.log(line);}});
   if(this.active!==session){this.stopRelay(i,session);return this.snapshot();}
   const options=kind==='pair'?{ps5Ip:console.host,hostId:console.hostId,systemVersion:console.firmware,prefixPath:prefix,duration:300}:{clientHost:console.host,hostId:console.hostId,systemVersion:console.firmware,interface:c.interface||'',hardware:Number(c.hardware)||0,approvalPrefixPath:prefix,output:c.output,libraryRoot:c.output,consoleManifest:true,metadataOnly:true};
   Object.assign(options,{oracleHost:'127.0.0.1',oraclePort:session.relay.port});
   const args=['-u','-c',runner,i.resources,kind==='pair'?'poc.dt_pair':'poc.dt_backend',...(kind==='pair'?['-']:['download','-'])];
   const child=session.child=this.spawn(i.python,args,{cwd:job,windowsHide:true,env:{...process.env,PYTHONPATH:i.resources}});let buffer='';
   child.stdout.on('data',chunk=>{buffer+=chunk;while(buffer.includes('\n')){const at=buffer.indexOf('\n'),line=buffer.slice(0,at);buffer=buffer.slice(at+1);session.chain=session.chain.then(()=>{if(this.active!==session)return;let event;try{event=JSON.parse(line);}catch{return;}if(event.type==='error')throw Error(event.message||'Console setup failed');if(event.type==='powerRequired'){this.state.prompt={kind:'download-power',message:'Briefly press the PS5 power button for about one second, then release at the beep. Do this only now because the backend requested it.'};this.update('running',this.state.prompt.message);}else if(event.type==='paired'){if(!existingPairingPrefix(i.profile,identity))throw Error('Pairing was not saved');session.completed=true;this.update('running','Pairing saved. Return to the PS5 home screen, then choose Load PS5 players.');}else if(event.type==='done'&&kind==='players'){session.completed=true;this.state.prompt=null;}else if(event.type==='status'){if(Number(event.step)>=3)this.state.prompt=null;this.update('running',String(event.message||''));}}).catch(e=>this.complete(i,session,false,e.message));}});
   child.stderr.on('data',line=>{if(this.active===session)this.log(String(line));});child.on('error',e=>this.complete(i,session,false,e.message));
   child.on('close',code=>{session.chain=session.chain.then(async()=>{if(this.active!==session)return;if(code!==0||!session.completed)return this.complete(i,session,false,'Console setup ended before completion. Your saves were not changed.');if(kind==='players'){const {resolveMetadata}=this.requireModule(path.join(i.asar,'electron/download_layout.cjs'));const metadata=require('./console-user-metadata.cjs').resolveUserMetadata(c.output,console.hostId,resolveMetadata);const result=await this.helper(i,{op:'users',metadata});fs.writeFileSync(path.join(i.profile,'account-list.json'),JSON.stringify({accounts:result.users.map(u=>({name:u.name,id:u.account}))}));}this.state.prompt=null;this.complete(i,session,true,kind==='pair'?'PS5 paired. Return to its home screen, then click Load PS5 players.':'Players loaded. The backend may restart your PS5 after closing its metadata session. Select your player when it is ready.');}).catch(e=>this.complete(i,session,false,e.message));});
   child.stdin.on('error',e=>{if(this.active===session)this.complete(i,session,false,e.message);});child.stdin.end(JSON.stringify(options)+'\n');
  }catch(e){this.complete(i,session,false,e.message);throw e;}
  return this.snapshot();
 }
}
module.exports={IntegratedTransfer};
