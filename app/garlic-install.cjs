'use strict';
// Find the installed GarlicTransfer. Its NSIS installer lets the user install per user (the default),
// for all users (Program Files) or into any folder, so the default per-user path is not enough.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const UNINSTALL=['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'];
function complete(dir){
 const resources=path.join(dir,'resources');
 return fs.existsSync(path.join(dir,'GarlicTransfer.exe'))&&fs.existsSync(path.join(resources,'app.asar'))&&fs.existsSync(path.join(resources,'python','python.exe'));
}
function values(text){
 // `reg query KEY` output: "    Name    REG_SZ    data"
 const out={};for(const line of String(text).split(/\r?\n/)){const m=line.match(/^\s{2,}(\S.*?)\s{2,}REG_(?:EXPAND_)?SZ\s{2,}(.*)$/);if(m)out[m[1]]=m[2].trim();}return out;
}
function registryFolders(run){
 const dirs=[];
 for(const root of UNINSTALL){
  let found='';try{found=run('reg',['query',root,'/s','/f','GarlicTransfer','/d']);}catch{continue;}
  const keys=[...new Set(String(found).split(/\r?\n/).filter(l=>/^HKEY_/i.test(l.trim())).map(l=>l.trim()))];
  for(const key of keys){
   let v;try{v=values(run('reg',['query',key]));}catch{continue;}
   if(!/^GarlicTransfer\b/i.test(v.DisplayName||''))continue;
   const unquote=s=>String(s||'').replace(/^"+|"+$/g,'').replace(/,\d+$/,'').replace(/"\s+.*$/,'');
   if(v.InstallLocation)dirs.push(unquote(v.InstallLocation));
   for(const name of ['UninstallString','DisplayIcon'])if(v[name])dirs.push(path.dirname(unquote(v[name].split(/"\s+\//)[0])));
  }
 }
 return dirs;
}
// A folder the user chose with "GarlicTransfer is in another folder…", remembered in Twist It's own data folder.
let chosenFile=null;
function useChosenLocationFile(file){chosenFile=file;}
function chosenDir(){if(!chosenFile)return null;try{const j=JSON.parse(fs.readFileSync(chosenFile,'utf8'));return typeof j.dir==='string'&&j.dir?j.dir:null;}catch{return null;}}
function saveChosenDir(dir){
 if(!chosenFile)throw Error('Twist It is not ready yet. Try again in a moment.');
 if(!complete(dir))throw Error('That folder is not a complete GarlicTransfer install (it needs GarlicTransfer.exe, resources\\app.asar and resources\\python\\python.exe). Choose GarlicTransfer.exe in the folder where GarlicTransfer is installed.');
 fs.mkdirSync(path.dirname(chosenFile),{recursive:true});fs.writeFileSync(chosenFile,JSON.stringify({dir:path.resolve(dir)}));
 return path.resolve(dir);
}
function findGarlicInstall({env=process.env,platform=process.platform,chosen=chosenDir(),run=(cmd,args)=>cp.execFileSync(cmd,args,{encoding:'utf8',windowsHide:true,timeout:5000})}={}){
 const checked=[],seen=new Set();
 const consider=dir=>{if(!dir)return null;const d=path.resolve(dir),k=d.toLowerCase();if(seen.has(k))return null;seen.add(k);checked.push(d);return complete(d)?d:null;};
 if(env.GARLIC_TRANSFER_EXE){const d=consider(path.dirname(env.GARLIC_TRANSFER_EXE));if(d)return {dir:d,checked,source:'GARLIC_TRANSFER_EXE'};}
 if(chosen){const d=consider(chosen);if(d)return {dir:d,checked,source:'folder you chose'};}
 const fixed=[env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Programs','GarlicTransfer'),env.ProgramFiles&&path.join(env.ProgramFiles,'GarlicTransfer'),env['ProgramFiles(x86)']&&path.join(env['ProgramFiles(x86)'],'GarlicTransfer'),env.ProgramW6432&&path.join(env.ProgramW6432,'GarlicTransfer')];
 for(const dir of fixed){const d=consider(dir);if(d)return {dir:d,checked,source:'default folder'};}
 if(platform==='win32')for(const dir of registryFolders(run)){const d=consider(dir);if(d)return {dir:d,checked,source:'Windows install record'};}
 return {dir:null,checked,source:null};
}
module.exports={findGarlicInstall,useChosenLocationFile,saveChosenDir,chosenDir,_values:values,_registryFolders:registryFolders};
