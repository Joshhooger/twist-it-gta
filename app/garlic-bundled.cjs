'use strict';
// Twist It owns this profile; GarlicTransfer's installed profile is read-only input.
const fs=require('fs'),path=require('path');
const {readOwnSettings,parse}=require('./garlic-settings.cjs');
function backend({resources=process.resourcesPath,source=path.join(__dirname,'../vendor/garlic-transfer')}={}){
 const root=resources&&path.join(resources,'garlic');
 const dir=root&&fs.existsSync(path.join(root,'UPSTREAM.json'))?root:fs.existsSync(path.join(source,'UPSTREAM.json'))?source:null;
 if(!dir)return null;
 const python=path.join(dir,'python',process.platform==='win32'?'python.exe':'bin/python3');
 if(!fs.existsSync(python))return null;
 const meta=JSON.parse(fs.readFileSync(path.join(dir,'UPSTREAM.json'),'utf8'));
 return {bundled:true,resources:dir,asar:dir,python,version:meta.tag.replace(/^v/,''),profileName:'twist-it-garlic',foundBy:'built into Twist It',installDir:dir};
}
class Profile{
 constructor({root,appData,documents}){this.root=root;this.appData=appData;this.documents=documents;this.file=path.join(root,'config.ini');}
 defaults(){return {serverUrl:'https://garlicsaves.com',useRemoteOracle:'true',output:path.join(this.root,'library'),assets:path.join(this.root,'library'),workerKey:'',sourcePort:'1004',dataPort:'1005',discoveryPort:'1006'};}
 read(){
  const values={...this.defaults(),...(fs.existsSync(this.file)?parse(fs.readFileSync(this.file,'utf8')):{})};
  return {found:fs.existsSync(this.file),file:this.file,profile:this.root,key:values.workerKey||'',values,libraryFound:fs.existsSync(values.output)};
 }
 write(values){
  const allow=['workerKey','workerKeyRevision','installationId','authorizedUser','output','assets','interface','hardware','sourcePort','dataPort','discoveryPort','preferIpv6'];
  const next={...this.read().values};for(const key of allow)if(values[key]!==undefined){if(/[\r\n]/.test(String(values[key])))throw Error('Invalid saved setting');next[key]=String(values[key]);}
  // This first integration uses the official service only, with its normal device approval.
  next.serverUrl='https://garlicsaves.com';next.useRemoteOracle='true';
  fs.mkdirSync(this.root,{recursive:true});fs.mkdirSync(next.output,{recursive:true});
  const tmp=this.file+'.tmp';fs.writeFileSync(tmp,Object.entries(next).map(([k,v])=>k+'='+v).join('\n')+'\n',{mode:0o600});fs.renameSync(tmp,this.file);
  return this.read();
 }
 autoImportExisting(){
  if(this.read().found)return false;
  const prior=readOwnSettings({appData:this.appData,documents:this.documents,profileName:'garlic-transfer'});
  if(!prior.key||prior.values.useRemoteOracle==='false')return false;
  this.importExisting();return true;
 }
 importExisting(){
  const prior=readOwnSettings({appData:this.appData,documents:this.documents,profileName:'garlic-transfer'});
  if(!prior.key)throw Error('No saved Garlic sign-in found. Use Sign in with GarlicSaves.');
  if(prior.values.useRemoteOracle==='false')throw Error('This saved setup uses a local oracle. Sign in with GarlicSaves for the built-in service.');
  const saved=this.write(prior.values),from=path.join(prior.profile,'pairings'),to=path.join(this.root,'pairings');
  if(fs.existsSync(from))for(const item of fs.readdirSync(from,{withFileTypes:true})){
   if(!item.isDirectory()||!/^([0-9a-f]{12})-([0-9a-f]{8})$/i.test(item.name))continue;
   const file=path.join(from,item.name,'pairing-prefix.bin'),target=path.join(to,item.name,'pairing-prefix.bin');
   try{const st=fs.lstatSync(file);if(st.isFile()&&!st.isSymbolicLink()&&st.size===32&&!fs.existsSync(target)){fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target,fs.constants.COPYFILE_EXCL);}}catch(e){if(e.code!=='ENOENT')throw e;}
  }
  const accounts=path.join(prior.profile,'account-list.json'),ownAccounts=path.join(this.root,'account-list.json');
  if(!fs.existsSync(ownAccounts)&&fs.existsSync(accounts)){const parsed=JSON.parse(fs.readFileSync(accounts,'utf8')),rows=(parsed.accounts||[]).filter(a=>typeof a.name==='string'&&/^[0-9a-f]{16}$/i.test(a.id)).map(a=>({name:a.name,id:a.id}));if(rows.length)fs.writeFileSync(ownAccounts,JSON.stringify({accounts:rows},null,2),{flag:'wx',mode:0o600});}
  return saved;
 }
}
class DeviceLogin{
 constructor({profile,authorize,openExternal,registerSecret=()=>{}}){Object.assign(this,{profile,authorize,openExternal,registerSecret});this.state={status:'idle'};this.generation=0;}
 view(){return {...this.state};}
 cancel(){this.generation++;this.state={status:'cancelled',message:'Sign-in cancelled.'};return this.view();}
 start(){
  if(this.state.status==='pending'||this.state.status==='starting')return this.view();
  const generation=++this.generation,valid=()=>{if(generation!==this.generation)throw Error('Sign-in cancelled');};
  this.state={status:'starting',message:'Opening GarlicSaves sign-in…'};
  this.task=(async()=>{
   try{
    const result=await this.authorize({serverUrl:'https://garlicsaves.com',name:'Twist It GTA',
     onPending:detail=>{valid();const url=new URL(detail.verificationUri);if(url.origin!=='https://garlicsaves.com')throw Error('Unexpected GarlicSaves approval address');this.state={status:'pending',message:'Sign in in your browser and approve the code.',userCode:detail.userCode,verificationUri:url.href};},
     openExternal:async uri=>{valid();if(new URL(uri).origin!=='https://garlicsaves.com')throw Error('Unexpected approval address');await this.openExternal(uri);},
     onBrowserOpenFailed:()=>{valid();this.state.message='Browser could not open. Copy the sign-in link below into your browser.';},
     // Stop polling after cancellation; never persist credentials from a cancelled flow.
     sleep:ms=>new Promise((resolve,reject)=>setTimeout(()=>{try{valid();resolve();}catch(e){reject(e);}},ms))});
    valid();this.registerSecret(result.workerKey);this.profile.write({...result,workerKeyRevision:2});this.state={status:'done',message:'Signed in. Your key is saved automatically.',authorizedUser:result.authorizedUser||''};
   }catch(e){if(generation===this.generation)this.state={status:'failed',message:'GarlicSaves sign-in did not finish. Try again.'};}
  })();return this.view();
 }
}
module.exports={backend,Profile,DeviceLogin};
