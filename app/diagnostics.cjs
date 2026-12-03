'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{pack}=require('./service/archive.cjs');
class Diagnostics{
 constructor(root){this.root=root;this.secrets=new Set();fs.mkdirSync(root,{recursive:true});this.run=Date.now()+'-'+crypto.randomBytes(3).toString('hex');this.part=0;this.file=this.nextFile();this.lastStatus='';}
 nextFile(){return path.join(this.root,this.run+'-'+this.part+'.jsonl');}
 register(...values){for(const v of values)if(typeof v==='string'&&v.length>=8)this.secrets.add(v);}
 scrub(value){let s=String(value);for(const secret of this.secrets)s=s.split(secret).join('[secret removed]');
  s=s.replace(/\bBearer\s+[^\s,"'}]+/gi,'Bearer [removed]').replace(/\b(Authorization|Cookie|Set-Cookie):[^\r\n]*/gi,'$1: [removed]');
  s=s.replace(/((?:api[-_ ]?key|worker[-_ ]?key|job[-_ ]?token|authorization|cookie|password|access[-_ ]?token|client[-_ ]?secret|nonce|private[-_ ]?key)\s*["']?\s*[:=]\s*["']?)([^\s,"'}]+)/gi,'$1[removed]');
  s=s.replace(/\bBearer\s+\S+/gi,'Bearer [removed]').replace(/\bAIza[\w-]{20,}\b/g,'[API key removed]').replace(/\b(?:[0-9a-f]{2}[ :]){8,}[0-9a-f]{2}\b/gi,'[hex payload removed]').replace(/\b[A-Za-z0-9+/]{80,}={0,2}/g,'[encoded payload removed]').replace(/\b[0-9a-f]{32,}\b/gi,'[long hex removed]').replace(/\b([0-9a-f]{12}|[0-9a-f]{16})\b/gi,m=>'[ID …'+m.slice(-4)+']').replace(/\b\d{16,20}\b/g,'[account removed]');
  if(process.env.USERPROFILE)s=s.split(process.env.USERPROFILE).join('%USERPROFILE%');
  return s;
 }
 sanitize(value){if(typeof value==='string')return this.scrub(value);if(Array.isArray(value))return value.map(v=>this.sanitize(v));if(value&&typeof value==='object'){const out={};for(const [k,v] of Object.entries(value))out[k]=/api.?key|worker.?key|job.?token|authorization|cookie|password|access.?token|private.?key/i.test(k)?'[removed]':this.sanitize(v);return out;}return value;}
 record(kind,data){try{const line=JSON.stringify(this.sanitize({time:new Date().toISOString(),kind,data}));if(fs.existsSync(this.file)&&fs.statSync(this.file).size>5*1024*1024){this.part++;this.file=this.nextFile();}fs.appendFileSync(this.file,line+'\n','utf8');}catch{/* Logging must never break save editing. */}}
 status(state){const summary=JSON.stringify({status:state.status,message:state.message,prompt:state.prompt});if(summary!==this.lastStatus){this.lastStatus=summary;this.record('garlic.status',JSON.parse(summary));}}
 files(){return fs.readdirSync(this.root).filter(n=>n.endsWith('.jsonl')).sort().map(n=>path.join(this.root,n)).filter(p=>fs.lstatSync(p).isFile()&&!fs.lstatSync(p).isSymbolicLink());}
 preview(){const files=this.files(),last=files.slice(-4).map(p=>this.scrub(fs.readFileSync(p,'utf8'))).join('');return {text:last.slice(-200000)||'No log entries yet.',retainedFiles:files.length,bytes:files.reduce((n,p)=>n+fs.statSync(p).size,0)};}
 export(destination,{summary,notes,backendLogs=[]}={}){
  const entries=[{name:'START-HERE.txt',data:Buffer.from('Twist It GTA support report\nLogs are redacted. No save files, profiles, config.ini, pairing credentials or tokens are included.\nContains all retained Twist It diagnostics since logging was introduced, plus available GarlicTransfer backend logs. Earlier sessions may have no logs. No data was uploaded by this export.\n')},
   {name:'summary.json',data:Buffer.from(JSON.stringify(this.sanitize(summary),null,2))},{name:'what-happened.txt',data:Buffer.from(this.scrub(notes||'No description supplied.'))}];
  let total=0;
  for(const p of this.files()){total+=fs.statSync(p).size;if(total>350*1024*1024)throw Error('Retained logs exceed 350 MB. Contact support to choose the relevant log sessions; no logs were deleted.');entries.push({name:'twist-it/'+path.basename(p),data:Buffer.from(this.scrub(fs.readFileSync(p,'utf8')))});}
  for(let n=0;n<backendLogs.length;n++){const p=backendLogs[n];if(!fs.existsSync(p)||fs.lstatSync(p).isSymbolicLink()||!fs.lstatSync(p).isFile())continue;const size=fs.statSync(p).size;total+=size;if(total>350*1024*1024)throw Error('Backend logs exceed the report size limit. No logs were deleted.');entries.push({name:'garlic/backend-'+String(n+1).padStart(3,'0')+'.log',data:Buffer.from(this.scrub(fs.readFileSync(p,'utf8')))});}
  fs.writeFileSync(destination,pack(entries));return {output:destination,files:entries.length};
 }
}
module.exports={Diagnostics};
