const {readOwnSettings}=require('./garlic-settings.cjs');
'use strict';
// Thin orchestration over earthonion/GarlicTransfer's installed backend.
// Pairing, metadata generation, oracle protocol and console transport stay upstream.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const moduleRunner='import sys,runpy;root,module,*args=sys.argv[1:];sys.path.insert(0,root);sys.argv=[module,*args];runpy.run_module(module,run_name="__main__")';
class ConsoleTransfer {
 constructor({root,appData,documents=path.join(require('os').homedir(),'Documents'),engine,notify=()=>{},auditLog=()=>{},registerSecret=()=>{},spawn=cp.spawn,requireModule=require,processRunning=()=>require('./garlic-process.cjs').inspect().running}){
  Object.assign(this,{root,appData,documents,engine,notify,auditLog,registerSecret,spawn,requireModule,processRunning});this.plans=new Map();this.consoles=[];this.active=null;
  this.state={status:'idle',message:'Choose a console and user before starting.',logs:[]};
 }
 installed(){
  const found=require('./garlic-install.cjs').findGarlicInstall();
  if(!found.dir)throw Error('Install GarlicTransfer 0.4.0 or newer, open it and authenticate first. Twist It could not find GarlicTransfer in: '+(found.checked.join('; ')||'no folders')+'. If it is installed somewhere else, click "GarlicTransfer is in another folder…" and choose GarlicTransfer.exe.');
  const executable=path.join(found.dir,'GarlicTransfer.exe');
  const resources=path.join(found.dir,'resources'),asar=path.join(resources,'app.asar');
  const pkg=JSON.parse(fs.readFileSync(path.join(asar,'package.json'),'utf8'));
  const [major,minor]=pkg.version.split('.').map(Number);
  if(!(major>0||minor>=4))throw Error('Update GarlicTransfer to 0.4.0 or newer first.');
  return {resources,asar,executable,installDir:found.dir,foundBy:found.source,version:pkg.version,python:path.join(resources,'python/python.exe'),profile:path.join(this.appData,pkg.name||'garlic-transfer'),profileName:pkg.name||'garlic-transfer'};
 }
 config(i=this.installed()){
  const saved=readOwnSettings({appData:this.appData,documents:this.documents,resources:i.resources,profileName:i.profileName});
  if(!saved.found)throw Error('Open GarlicTransfer and sign in once. Return here and click Check setup; your saved sign-in will be reused automatically.');
  i.profile=saved.profile;this.registerSecret(saved.key);
  if(!saved.libraryFound)throw Error('Your GarlicTransfer settings were found. Browse this PS5 once in GarlicTransfer so its save library exists, then check setup again.');
  return saved.values;
 }
 scrub(message){let s=String(message);if(this.key)s=s.split(this.key).join('[key hidden]');return s.replace(/(job_token|X-Worker-Key|authorization)["'\s:=]+\S+/gi,'$1 [hidden]').slice(0,1600);}
 update(status,message){this.state.status=status;this.state.message=this.scrub(message);this.notify(this.snapshot());}
 log(line){if(!line.trim())return;this.auditLog(this.scrub(line));this.state.logs.push(this.scrub(line));this.state.logs=this.state.logs.slice(-120);this.notify(this.snapshot());}
 snapshot(){return JSON.parse(JSON.stringify(this.state));}
 run(i,args,input){
  return new Promise((resolve,reject)=>{
   const child=this.spawn(i.python,args,{cwd:this.root,windowsHide:true,env:{...process.env,PYTHONPATH:i.resources}});
   if(this.active)this.active.preparingChild=child;
   let out='',err='';child.stdout.on('data',b=>{out+=b;if(out.length>8e6)child.kill();});child.stderr.on('data',b=>err+=b);
   child.on('error',reject);child.on('close',code=>{if(code)return reject(Error(this.scrub(err||out||'GarlicTransfer backend failed')));try{resolve(JSON.parse(out.trim().split('\n').pop()));}catch{reject(Error('GarlicTransfer returned an unreadable response'));}});
   if(input)child.stdin.end(JSON.stringify(input));else child.stdin.end();
  });
 }
 async helper(i,q){const r=await this.run(i,[path.join(__dirname,'console-transfer.py')],{...q,resources:i.resources});if(!r.ok)throw Error(r.error);return r.data;}
 async setup(){
  const i=this.installed(),c=this.config(i);fs.mkdirSync(this.root,{recursive:true});
  return {version:i.version,hasKey:!!c.workerKey,status:this.snapshot(),library:c.output};
 }
 async discover({address=this.discoveryAddress||''}={}){
  address=String(address).trim();
  if(address){const p=address.split('.').map(Number);if(require('net').isIP(address)!==4||!(p[0]===10||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168))||p[3]===0||p[3]===255)throw Error('Enter the PS5 local IPv4 address, for example 192.168.1.20.');}
  if(this.discovering)return this.discovering;
  this.discoveryAddress=address;
  this.discovering=this.discoverAt(address).finally(()=>{this.discovering=null;});return this.discovering;
 }
 async discoverAt(address){
  if(this.active)throw Error('Wait for the current transfer to finish.');
  const i=this.installed(),c=this.config(i);fs.mkdirSync(this.root,{recursive:true});
  const {discoveryRoutes}=this.requireModule(path.join(i.asar,'electron/discovery.cjs'));
  const r=await this.run(i,['-c',moduleRunner,i.resources,'poc.dt_discovery','--routes',JSON.stringify(address?[{bind:'',target:address}]:discoveryRoutes()),'--port',String(Number(c.discoveryPort)||1006)]);
  this.consoles=(r.consoles||[]).filter(x=>(!address||x.host===address)&&/^[0-9a-f]{12}$/i.test(x.hostId)&&/^[0-9a-f]{8}$/i.test(x.firmware)).map(x=>({...x,seen:Date.now()}));
  this.auditLog(JSON.stringify({event:'console.discovery',direct:!!address,found:this.consoles.length}));
  return this.consoles.map(({hostId,name,firmware,host})=>({hostId,name,firmware,host}));
 }
 async users(hostId){
  const i=this.installed(),c=this.config(i),console=this.consoles.find(x=>x.hostId===hostId);
  if(!console)throw Error('Find and select your console first.');
  const {resolveMetadata}=this.requireModule(path.join(i.asar,'electron/download_layout.cjs'));
  const metadata=require('./console-user-metadata.cjs').resolveUserMetadata(c.output,console.hostId,resolveMetadata);
  const result=await this.helper(i,{op:'users',metadata});
  if(!Array.isArray(result.users)||!result.users.length)throw Error('This PS5 has no saved players with a usable PSN account ID. Browse its save list in GarlicTransfer while signed into the player, close GarlicTransfer, then Refresh players.');
  return {...result,metadata};
 }
 async currentConsole(hostId){let console=this.consoles.find(x=>x.hostId===hostId);if(!console)throw Error('Choose your PS5 first.');if(Date.now()-console.seen>180000){await this.discover({address:console.host});console=this.consoles.find(x=>x.hostId===hostId);if(!console)throw Error('Your selected PS5 is not reachable. Turn it on, then click Review transfer to retry. I will not select another console.');}return console;}
 async destination({id,hostId,userId,titleId}){
  if(this.active)throw Error('Another console operation is running.');
  const i=this.installed(),c=this.config(i),console=await this.currentConsole(hostId);
  const s=this.engine.get(id);if(this.engine.busy(s)||!s.summary.encrypted_containers)throw Error('Finish encrypting this package before sending it.');
  if(!/^PPSA\d{5}$/.test(titleId||''))throw Error('Select the title ID from the original save folder before reviewing the transfer.');
  const titles=new Set((s.summary.accounts||[]).map(a=>a.TITLE_ID).filter(Boolean));
  if(titles.size&&(!titles.has(titleId)||titles.size!==1))throw Error('The selected game title does not match the save metadata.');
  const {existingPairingPrefix}=this.requireModule(path.join(i.asar,'electron/pairing_store.cjs'));
  const pairing=existingPairingPrefix(i.profile,{hostId:console.hostId,systemVersion:console.firmware});
  if(!pairing)throw Error('Pair this console in GarlicTransfer first. No pairing for its current firmware was found.');
  const {users,metadata}=await this.users(hostId),found=users.find(u=>u.id===userId);
  if(!found)throw Error('Choose an existing user on this console.');
  const user={...found,account:require('./service/identity.cjs').account(found.account)};
  const known=(s.jobs||[]).filter(j=>j.output===s.current&&j.status==='done'&&j.operation!=='decrypt').at(-1)?.account;
  return {i,c,console,s,user,metadata,known,pairing,titleId};
 }
 destinationView({console,s,user,known,titleId}){return {requiresResign:true,id:s.id,file:s.name,hostId:console.hostId,userId:user.id,console:console.name,host:console.host,user:user.name,account:user.account,previousAccount:known||null,title:titleId};}
 async resignForUser(q,key){
  this.plans.clear();
  const destination=await this.destination(q);
  if(require('./service/identity.cjs').account(q.account)!==destination.user.account)throw Error('The receiving player account changed. Review the transfer again before resigning.');
  const session=await this.engine.submit(q.id,'resign',destination.user.account,key||destination.c.workerKey);
  return {pending:true,session,destination:this.destinationView(destination)};
 }
 async prepare(q){
  this.plans.clear();
  const destination=await this.destination(q),{i,console,s,user,metadata,known,pairing,titleId}=destination;
  if(known&&known.toLowerCase()!==user.account)return this.destinationView(destination);
  const id=q.id;
  const job=path.join(this.root,crypto.randomUUID());fs.mkdirSync(job,{recursive:true});
  const archive=path.join(job,'encrypted-save.zip');this.engine.export(id,archive);
  const staged=await this.helper(i,{op:'prepare',job,archive,metadata,titleId,userId:user.id,userName:user.name});
  if(!/^PPSA\d{5}$/.test(staged.title))throw Error('Only an encrypted PS5 save package can be transferred.');
  const prefix=path.join(job,'pairing-prefix.bin');fs.copyFileSync(pairing,prefix);
  const token=crypto.randomUUID(),plan={token,id,revision:s.revision,current:s.current,hash:hash(s.current),archiveHash:hash(archive),archive,console,user,staged,job,prefix,expires:Date.now()+180000};
  this.plans.clear();this.plans.set(token,plan);
  return {id:s.id,hostId:console.hostId,userId:user.id,token,file:s.name,console:console.name,host:console.host,user:user.name,account:user.account,title:staged.title,files:staged.files,ownershipKnown:!!known};
 }
 connectionActivity(i,s,line){
  if(/\[cmd\] session ended:|\[data\] (?:connection|session) ended:/.test(line)){
   if(s.reconnectTimer)clearTimeout(s.reconnectTimer);
   this.update('running','The connection paused. Waiting for your PS5 to reconnect. Check its screen and keep Twist It open.');
   s.reconnectTimer=setTimeout(()=>{if(this.active===s)this.complete(i,s,false,'The PS5 did not reconnect after its connection paused. Check the console error before starting another transfer.');},60000);s.reconnectTimer.unref?.();return;
  }
  if(/\[(?:tcp|data)\] connection from|\[data\] cmd=|GFP5 (?:chunk|file complete)|response complete cmd=/.test(line)&&s.reconnectTimer){clearTimeout(s.reconnectTimer);s.reconnectTimer=null;this.update('running','Your PS5 is communicating with Twist It again. Continuing the transfer.');}
 }
 async start({token,acknowledged},key){
  if(this.active)throw Error('A transfer is already running.');
  const p=this.plans.get(token);this.plans.delete(token);
  if(!p||!acknowledged||Date.now()>p.expires)throw Error('Review the transfer again and confirm the destination.');
  const s=this.engine.get(p.id);
  if(this.engine.busy(s)||s.revision!==p.revision||s.current!==p.current||hash(s.current)!==p.hash||hash(p.archive)!==p.archiveHash)throw Error('The save changed after review. Prepare the transfer again.');
  const i=this.installed(),c=this.config(i);
  if(c.useRemoteOracle==='false')throw Error('This integration currently requires GarlicTransfer volunteer-worker mode. Set it up there first.');
  this.key=String(key||c.workerKey||'').trim();if(!this.key)throw Error('Sign in through GarlicTransfer or add your own GarlicSaves key in Settings first.');
  if(this.processRunning())throw Error('Close GarlicTransfer before starting so both apps do not use the same transfer ports.');
  const session={child:null,relay:null,finished:false,reboot:false,authenticated:false};this.active=session;
  this.registerSecret(this.key);this.state.direction='upload';this.state.sessionId=p.id;this.state.prompt={kind:'upload-menu',message:'On the PS5: Settings → System → System Software → Data Transfer → Continue. Select Twist It GTA - Garlic, then Start transfer. If asked for the SOURCE power button, wait: the backend sends it automatically. Do NOT press the destination PS5 power button.'};this.state.logs=[];this.update('starting','Running GarlicTransfer backend…');
  try{
   const {startRemoteOracle}=this.requireModule(path.join(i.asar,'electron/remote_oracle.cjs'));
   session.relay=await startRemoteOracle({serverUrl:c.serverUrl||'https://garlicsaves.com',workerKey:this.key,onLog:line=>this.log(line)});
   if(this.active!==session){this.stopRelay(i,session);return this.snapshot();}
   const env={...process.env,PYTHONPATH:i.resources,DT_METADATA:p.staged.metadata,DT_ASSETS:p.staged.assets,DT_MANIFEST:p.staged.manifest,DT_USER_REGISTRY:p.staged.registry||'',
    DT_UPLOAD_KIND:'external',DT_LOG:path.join(p.job,'transfer.log'),DT_PAIRING_PREFIX:p.prefix,DT_EXPECTED_HOST_ID:p.console.hostId,
    DT_EXIT_ON_EOF:'1',DT_AUTO_POWER:'1',DT_PORT:String(Number(c.sourcePort)||1004),DT_DATA_PORT:String(Number(c.dataPort)||1005),
    DT_DISCOVERY_PORT:String(Number(c.discoveryPort)||1006),DT_HOST_NAME:'Twist It GTA - Garlic',
    DT_SYSTEM_VERSION:p.console.firmware,DT_ORACLE_HOST:'127.0.0.1',DT_ORACLE_PORT:String(session.relay.port)};
   session.child=this.spawn(i.python,['-u','-m','poc.dt_source'],{cwd:p.job,env,windowsHide:true});
   const lines=chunk=>{session.buffer=(session.buffer||'')+chunk;while(session.buffer.includes('\n')){const n=session.buffer.indexOf('\n'),line=session.buffer.slice(0,n);session.buffer=session.buffer.slice(n+1);if(this.active!==session)return;this.log(line);
    const wasSent=session.finished;const done=require('./upload-completion.cjs').observe(session,line,p.staged.files.length);if(!wasSent&&session.finished)this.update('running','All save files sent. Waiting for the final console acknowledgment.');
    if(done)this.complete(i,session,true,'GarlicTransfer reports the upload completed.');
    else this.connectionActivity(i,session,line);
   }};
   session.child.stdout.on('data',b=>lines(String(b)));session.child.stderr.on('data',b=>this.log(String(b)));
   session.child.on('error',e=>this.complete(i,session,false,e.message));
   session.child.on('close',code=>this.complete(i,session,session.finished&&session.finalAck&&!session.streamFailed&&session.completedFiles>=p.staged.files.length&&code===0,session.finished&&session.finalAck&&!session.streamFailed&&session.completedFiles>=p.staged.files.length&&code===0?'GarlicTransfer reports the upload completed.':'Transfer ended before completion. Check the console before trying again.'));
   this.update('running','In PS5 Settings → System → System Software → Data Transfer, select this PC and follow the console prompts.');
  }catch(e){this.complete(i,session,false,e.message);throw e;}
  return this.snapshot();
 }
 stopRelay(i,s){if(s.relay){this.requireModule(path.join(i.asar,'electron/remote_oracle.cjs')).stopRemoteOracle(s.relay);s.relay=null;}}
 complete(i,s,ok,message){if(this.active!==s)return;clearTimeout(s.reconnectTimer);this.active=null;try{s.child?.stdin.end();s.child?.kill();}catch{}this.stopRelay(i,s);this.key='';this.update(ok?'done':'failed',message);}
 cancel(){const s=this.active;if(!s)return this.snapshot();clearTimeout(s.reconnectTimer);this.active=null;try{s.preparingChild?.kill();s.child?.stdin.end();s.child?.kill();}catch{}this.stopRelay(this.installed(),s);this.key='';this.update('cancelled','Stopped on this PC. Check the console; cancellation cannot undo data already sent.');return this.snapshot();}
}
module.exports={ConsoleTransfer};
