'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const {newer}=require('./release-updates.cjs');
// Electron's virtual ASAR filesystem cannot read the archive itself as raw bytes.
let diskFs;try{diskFs=require('original-fs');}catch{diskFs=fs;}
const REPO='Joshhooger/twist-it-gta',PREFIX=`https://github.com/${REPO}/releases/download/`;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const allowed=p=>typeof p==='string'&&p.length<240&&!p.includes('\\')&&!p.split('/').some(x=>!x||x==='.'||x==='..')&&/^(?:resources\/app\.asar|resources\/core\/[A-Za-z0-9_./-]+|Corresponding-Source\.zip|SOURCE\.json|LICENSE\.txt|NOTICE\.txt|THIRD_PARTY_NOTICES\.md)$/.test(p);
function urlOK(s){try{const u=new URL(s);return u.href.startsWith(PREFIX)&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}}
function verify(envelope,key,{current,buildId,electron}){
 if(!envelope||typeof envelope.signed!=='string'||envelope.signed.length>512000||typeof envelope.signature!=='string'||!crypto.verify(null,Buffer.from(envelope.signed),key,Buffer.from(envelope.signature,'base64')))throw Error('Update signature is invalid. Use the full installer.');
 const m=JSON.parse(envelope.signed);
 if(m.schema!==1||m.from!==current||m.baseBuildId!==buildId||m.electron!==electron||!newer(m.to,current))throw Error('This small update does not match this build. Use the full installer.');
 if(!urlOK(m.payloadUrl)||!/^\w[\w.-]*\.twupdate$/.test(m.payloadName)||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>256*1024*1024||!/^[a-f0-9]{64}$/.test(m.sha256))throw Error('Invalid update download.');
 if(!Array.isArray(m.files)||!m.files.length||m.files.length>500)throw Error('Invalid update file list.');
 const names=new Set();for(const f of m.files){if(!allowed(f.path)||names.has(f.path.toLowerCase())||!(f.before===null||/^[a-f0-9]{64}$/.test(f.before))||!(f.after===null||/^[a-f0-9]{64}$/.test(f.after))||f.before===null&&f.after===null)throw Error('Unsafe update file list.');names.add(f.path.toLowerCase());}
 if(!names.has('resources/app.asar')||!names.has('corresponding-source.zip')||!names.has('source.json'))throw Error('Update is missing application or corresponding source.');
 return m;
}
function target(root,relative){if(!allowed(relative))throw Error('Unsafe update path.');const p=path.resolve(root,...relative.split('/'));if(!p.startsWith(path.resolve(root)+path.sep))throw Error('Update escaped installation.');let parent=p;while(parent!==path.resolve(root)){if(fs.existsSync(parent)&&fs.lstatSync(parent).isSymbolicLink())throw Error('Update links are not supported.');parent=path.dirname(parent);}return p;}
function checkBase(root,m){for(const f of m.files){const p=target(root,f.path);if((diskFs.existsSync(p)?hash(diskFs.readFileSync(p)):null)!==f.before)throw Error('Installed files differ from this update. Use the full installer.');}}
async function readURL(url,max,fetcher=globalThis.fetch,redirect='error'){
 const r=await fetcher(url,{redirect,signal:AbortSignal.timeout(180000),headers:{'User-Agent':'Twist-It-GTA-update'}});if(!r.ok)throw Error('Update download failed. Try again or use the full installer.');
 if(r.url){const u=new URL(r.url);if(u.protocol!=='https:'||!['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(u.hostname))throw Error('Unexpected update download host.');}
 const chunks=[];let n=0;for await(const c of r.body){n+=c.length;if(n>max)throw Error('Update download is too large.');chunks.push(c);}return Buffer.concat(chunks);
}
function stage(root,dir,m,bytes){
 if(bytes.length!==m.bytes||hash(bytes)!==m.sha256)throw Error('Update download failed its integrity check.');checkBase(root,m);
 const payload=JSON.parse(zlib.gunzipSync(bytes,{maxOutputLength:512*1024*1024}));
 if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('Invalid update payload.');
 const expected=m.files.filter(f=>f.after!==null);if(Object.keys(payload).length!==expected.length)throw Error('Unexpected update payload files.');
 const decoded=expected.map(f=>{if(typeof payload[f.path]!=='string')throw Error('Missing update file.');const b=Buffer.from(payload[f.path],'base64');if(hash(b)!==f.after)throw Error('Update file failed integrity check.');return [f,b];});
 fs.mkdirSync(dir,{recursive:false});fs.mkdirSync(path.join(dir,'new'));fs.mkdirSync(path.join(dir,'backup'));
 for(let i=0;i<decoded.length;i++)fs.writeFileSync(path.join(dir,'new',String(m.files.indexOf(decoded[i][0]))),decoded[i][1],{flag:'wx'});
 return m;
}
function create({current,buildId,electron,installRoot,updatesRoot,fetcher=globalThis.fetch,key=fs.readFileSync(path.join(__dirname,'update-public-key.pem'))}){
 let offered=null,installing=false;
 async function offer(release){
  offered=null;const name=`Twist-It-GTA-${release.version}-from-${current}-update.json`;
  const asset=(release.assets||[]).find(a=>a.name===name&&a.state==='uploaded'&&a.size>0&&a.size<600000&&urlOK(a.browser_download_url));
  if(!asset)return null;
  try{const envelope=JSON.parse((await readURL(asset.browser_download_url,600000,fetcher,'follow')).toString());const m=verify(envelope,key,{current,buildId,electron});if(m.to!==release.version)throw Error('Version mismatch');checkBase(installRoot,m);offered=m;return {version:m.to,bytes:m.bytes};}catch{return null;}
 }
 async function prepare(){
  if(installing)throw Error('An update is already being prepared.');if(!offered)throw Error('Check for updates again.');installing=true;
  try{const m=offered,b=await readURL(m.payloadUrl,m.bytes,fetcher,'follow');const token=crypto.randomUUID();fs.mkdirSync(updatesRoot,{recursive:true});const dir=path.join(updatesRoot,token);stage(installRoot,dir,m,b);return {m,token,dir};}finally{installing=false;}
 }
 return {offer,prepare};
}
// How the last small update ended, read once from the status the apply script leaves in its folder.
// The update script writes complete / rolled-back / not-installed / recovery-needed; the app never saw these before.
function lastResult(updatesRoot,current,now=Date.now()){
 let dirs=[];
 try{dirs=fs.readdirSync(updatesRoot,{withFileTypes:true}).filter(d=>d.isDirectory()&&/^[a-f0-9-]{36}$/.test(d.name)).map(d=>path.join(updatesRoot,d.name)).filter(d=>fs.existsSync(path.join(d,'status.txt'))&&!fs.existsSync(path.join(d,'reported'))).map(d=>({d,t:fs.statSync(path.join(d,'status.txt')).mtimeMs})).sort((a,b)=>b.t-a.t);}catch{return null;}
 if(!dirs.length)return null;
 const {d,t}=dirs[0];const raw=fs.readFileSync(path.join(d,'status.txt'),'utf8').trim();
 let to='';try{to=String(JSON.parse(fs.readFileSync(path.join(d,'plan.json'),'utf8')).to||'');}catch{}
 const cut=raw.indexOf(':'),state=(cut<0?raw:raw.slice(0,cut)).trim(),detail=cut<0?'':raw.slice(cut+1).trim().slice(0,300);
 let kind;
 if(state==='complete'||state==='starting'&&to===current)kind='updated';
 else if(state==='rolled-back'||state==='not-installed')kind='failed';
 else if(state==='recovery-needed')kind='broken';
 else if(state==='applying'||state==='starting'){if(now-t<5*60000)return null;return markAll(dirs,{kind:'failed',to,current,detail:'the update was interrupted',when:new Date(t).toISOString()});}
 else kind='failed';
 return markAll(dirs,{kind,to,current,detail,when:new Date(t).toISOString()});
}
function markAll(dirs,result){for(const x of dirs)try{fs.writeFileSync(path.join(x.d,'reported'),'');}catch{}return result;}
module.exports={hash,allowed,urlOK,verify,target,checkBase,readURL,stage,create,lastResult};
