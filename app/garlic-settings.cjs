'use strict';
const fs=require('fs'),path=require('path');
function parse(text){
 const c={};for(const line of String(text).replace(/^\uFEFF/,'').split(/\r?\n/)){const t=line.trim();if(!t||t.startsWith(';')||t.startsWith('#'))continue;const at=t.indexOf('=');if(at<1)continue;const name=t.slice(0,at).trim();let value=t.slice(at+1).trim();if(value.length>1&&(['"',"'"].includes(value[0]))&&value.at(-1)===value[0])value=value.slice(1,-1);c[name]=value;}
 return c;
}
function readOwnSettings({appData,documents,resources,profileName='garlic-transfer',configOverride=process.env.GARLIC_TRANSFER_CONFIG}={}){
 if(!/^[a-zA-Z0-9 ._-]+$/.test(profileName)||profileName==='.'||profileName==='..')profileName='garlic-transfer';
 const candidates=[configOverride,...[profileName,'garlic-transfer','GarlicTransfer','Garlic Transfer'].map(n=>path.join(appData,n,'config.ini')),
  resources&&path.join(resources,'app','config.ini'),resources&&path.join(path.dirname(resources),'config.ini')].filter(Boolean);
 // Deterministic path order, never pick a config by timestamp or read another user.
 let file=null,values=null;
 for(const candidate of [...new Set(candidates)]){try{if(fs.statSync(candidate).isFile()){file=candidate;values=parse(fs.readFileSync(file,'utf8'));break;}}catch(e){if(e.code!=='ENOENT'&&e.code!=='ENOTDIR')throw Error('GarlicTransfer settings could not be read. Close it after setup, then check again.');}}
 if(!file)return {found:false,key:'',values:null};
 const v={serverUrl:'https://garlicsaves.com',useRemoteOracle:'true',...values};
 const defaultLibrary=path.join(documents,'GarlicTransfer');v.output=v.output?path.resolve(path.dirname(file),v.output):defaultLibrary;v.assets=v.assets?path.resolve(path.dirname(file),v.assets):v.output;
 const relative=path.relative(appData,path.dirname(file));
 const profile=relative&&!relative.startsWith('..')&&!path.isAbsolute(relative)?path.dirname(file):path.join(appData,profileName);
 return {found:true,file,profile,key:String(v.workerKey||'').trim(),values:v,libraryFound:fs.existsSync(v.output)};
}
module.exports={parse,readOwnSettings};
