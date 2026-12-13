'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function contained(root,name){const p=path.resolve(root,name),rel=path.relative(root,p);if(!rel||rel.startsWith('..')||path.isAbsolute(rel))throw Error('Invalid bundled backend path');return p;}
function stageGarlicBackend(root,out,{runtime=process.env.TWIST_GARLIC_PYTHON||path.join(process.env.LOCALAPPDATA||'','Programs/GarlicTransfer/resources/python')}={}){
 if(process.platform!=='win32')throw Error('The built-in runtime currently needs a platform-specific build.');
 const src=path.join(root,'vendor/garlic-transfer'),meta=JSON.parse(fs.readFileSync(path.join(src,'UPSTREAM.json'))),rt=JSON.parse(fs.readFileSync(path.join(src,'RUNTIME-WINDOWS.json')));
 const dest=path.join(out,'resources/garlic');
 function copy(base,entries,to){for(const [name,digest] of Object.entries(entries)){const input=contained(base,name),stat=fs.lstatSync(input);if(!stat.isFile()||stat.isSymbolicLink())throw Error('Invalid backend input: '+name);const bytes=fs.readFileSync(input);if(hash(bytes)!==digest)throw Error('Bundled backend input differs: '+name);const target=contained(to,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}}
 copy(src,meta.files,dest);copy(runtime,rt.files,path.join(dest,'python'));
 fs.copyFileSync(path.join(src,'UPSTREAM.json'),path.join(dest,'UPSTREAM.json'));
 fs.copyFileSync(path.join(src,'RUNTIME-WINDOWS.json'),path.join(dest,'RUNTIME-WINDOWS.json'));
 const sg=path.join(root,'app/vendor/save-garage'),sgMeta=JSON.parse(fs.readFileSync(path.join(sg,'UPSTREAM.json'))),sgDest=path.join(out,'resources/save-options');copy(sg,sgMeta.files,sgDest);for(const name of ['UPSTREAM.json','twist_worker.py'])fs.copyFileSync(path.join(sg,name),path.join(sgDest,name));
 const notices=path.join(out,'Third-party licences');fs.mkdirSync(notices,{recursive:true});fs.copyFileSync(path.join(src,'LICENSE'),path.join(notices,'GarlicTransfer-GPL-3.0.txt'));
 console.log('Bundled GarlicTransfer',meta.tag,'with',Object.keys(rt.files).length,'verified runtime files');
}
module.exports={stageGarlicBackend};
