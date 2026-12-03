'use strict';
const asar=require('@electron/asar');
const archive=process.argv[2];const names=asar.listPackage(archive);let checked=0;
for(const entry of names){
 const name=entry.replace(/\\/g,'/');
 if(/\.(?:py|pyc|map)$/.test(name)||/\/(?:__pycache__|node_modules|profiles|workspace-v2)\//.test(name))throw Error('Development file in ASAR');
 if(!/\.(?:js|cjs|json|html|css|md)$/.test(name))continue;
 const text=asar.extractFile(archive,require('path').normalize(name.replace(/^\//,''))).toString('utf8');
 if(/(?:AIza[0-9A-Za-z_-]{30,}|AQ\.[0-9A-Za-z_-]{25,}|gh[pousr]_[0-9A-Za-z]{25,}|github_pat_[0-9A-Za-z_]{25,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/.test(text))throw Error('Credential-shaped value in packaged '+name);
 checked++;
}
if(checked<10)throw Error('Incomplete package scan');
console.log(JSON.stringify({asarFiles:checked,credentialMatches:0,developmentFiles:0}));
