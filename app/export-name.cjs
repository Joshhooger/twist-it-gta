'use strict';
const path=require('path'),fs=require('fs');

function exportName(session){
 const encrypted=Number(session.summary?.encrypted_containers)>0;
 const ext=/\.zip$/i.test(session.current)?'zip':'sav';
 let stem=path.basename(String(session.name||'Save')).replace(/\.(zip|txt|sav|dat|jsav|bin)$/i,'');
 // Strip only terminal processing labels, including names from older Twist It exports.
 // A decoded copy of MySave-edited-enc.zip must not retain the old enc label.
 const suffix=/[-_ ]+(?:(?:edited[-_ ]+)?(?:enc|dec|encrypted|decrypted|decoded|ready)(?:[-_ ]+\d{10,17})?|edited)$/i;
 while(suffix.test(stem))stem=stem.replace(suffix,'');
 stem=stem.replace(/[. ]+$/,'')||'Save';
 return {stem,ext,encrypted,suffix:encrypted?'edited-enc':'edited-dec',filename:stem+'-'+(encrypted?'edited-enc':'edited-dec')+'.'+ext};
}

function exportPath(directory,session,exists=fs.existsSync){
 const name=exportName(session);let dest=path.join(directory,name.filename),n=2;
 // Put collision numbers before the format suffix so the filename always ends in edited-enc/dec.
 while(exists(dest))dest=path.join(directory,`${name.stem} (${n++})-${name.suffix}.${name.ext}`);
 return {...name,path:dest};
}
module.exports={exportName,exportPath};
