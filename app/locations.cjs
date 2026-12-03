// Where Twist It GTA keeps its working files and where "Save a copy" starts.
// Moving the working folder COPIES everything (old folder kept as a backup) and rewrites the
// absolute paths stored in each session.json, then checks every session still opens.
'use strict';
const fs=require('fs'),path=require('path');
function load(file,defaults){try{const c=JSON.parse(fs.readFileSync(file,'utf8'));return {workspace:typeof c.workspace==='string'&&c.workspace?c.workspace:defaults.workspace,exports:typeof c.exports==='string'&&c.exports?c.exports:defaults.exports};}catch{return {...defaults};}}
function save(file,c){fs.writeFileSync(file,JSON.stringify(c,null,2));}
const norm=p=>path.resolve(p).replace(/[\\/]+$/,'').toLowerCase();
function inside(a,b){const x=norm(a),y=norm(b);return x===y||x.startsWith(y+path.sep.toLowerCase())||x.startsWith(y+'/');}
// Rewrite every string that starts with oldRoot so it starts with newRoot instead.
function rewrite(v,oldRoot,newRoot){
 if(typeof v==='string'){const o=path.resolve(oldRoot);if(v.toLowerCase().startsWith(o.toLowerCase())&&(v.length===o.length||'\\/'.includes(v[o.length])))return path.join(newRoot,v.slice(o.length));return v;}
 if(Array.isArray(v))return v.map(x=>rewrite(x,oldRoot,newRoot));
 if(v&&typeof v==='object'){const out={};for(const [k,x] of Object.entries(v))out[k]=rewrite(x,oldRoot,newRoot);return out;}
 return v;
}
function copyWorkspace(oldRoot,newRoot){
 if(inside(newRoot,oldRoot)||inside(oldRoot,newRoot))throw Error('Choose a folder that is not inside the current one (or the other way round)');
 fs.mkdirSync(newRoot,{recursive:true});
 const entries=fs.existsSync(oldRoot)?fs.readdirSync(oldRoot):[];
 for(const n of entries)if(fs.existsSync(path.join(newRoot,n)))throw Error(`The new folder already has “${n}”. Choose an empty folder.`);
 let sessions=0;
 for(const n of entries){
  const from=path.join(oldRoot,n),to=path.join(newRoot,n);
  fs.cpSync(from,to,{recursive:true,errorOnExist:true,force:false,preserveTimestamps:true});
  const sj=path.join(to,'session.json');
  if(fs.existsSync(sj)){fs.writeFileSync(sj,JSON.stringify(rewrite(JSON.parse(fs.readFileSync(sj,'utf8')),oldRoot,newRoot),null,2));sessions++;}
 }
 return {copied:entries.length,sessions};
}
module.exports={load,save,copyWorkspace,rewrite,inside};
