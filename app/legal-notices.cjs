'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
function legalTexts(){
 const legal=path.join(__dirname,'legal');
 return {license:fs.readFileSync(path.join(legal,'GPL-3.0.txt'),'utf8'),notice:fs.readFileSync(path.join(legal,'Save-Garage-NOTICE.txt'),'utf8'),thirdParty:fs.readFileSync(path.join(legal,'THIRD-PARTY-NOTICES.txt'),'utf8')+'\n\nVehicle configuration data NOTICE:\n'+fs.readFileSync(path.join(legal,'Save-Garage-Variants-NOTICE.txt'),'utf8'),sourceAvailable:!!sourceArchive()};
}
function sourceArchive(){
 const dirs=[__dirname,...(process.resourcesPath?[path.dirname(process.resourcesPath)]:[])];
 for(const dir of dirs){const file=path.join(dir,'Corresponding-Source.zip'),meta=path.join(dir,'SOURCE.json');if(!fs.existsSync(file)||!fs.existsSync(meta))continue;const info=JSON.parse(fs.readFileSync(meta,'utf8'));if(!/^[a-f0-9]{40}$/.test(info.commit)||!/^[a-f0-9]{64}$/.test(info.sha256))throw Error('Invalid bundled source metadata');return {file,info};}
 return null;
}
function saveSource(dest){
 const source=sourceArchive();if(!source)throw Error('This development checkout has no bundled archive; source is available on GitHub');
 const bytes=fs.readFileSync(source.file),hash=crypto.createHash('sha256').update(bytes).digest('hex');if(hash!==source.info.sha256)throw Error('Bundled source archive failed its checksum');
 fs.writeFileSync(dest,bytes,{flag:'wx'});return {output:dest,sha256:hash,commit:source.info.commit};
}
module.exports={legalTexts,sourceArchive,saveSource};
