'use strict';
// Private signing material is supplied by path and never bundled or printed.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const {allowed,hash}=require('../app/small-updates.cjs');
function walk(root,relative=''){return fs.readdirSync(path.join(root,relative),{withFileTypes:true}).flatMap(e=>{const p=relative?relative+'/'+e.name:e.name;if(e.isSymbolicLink())throw Error('Links are not supported');return e.isDirectory()?walk(root,p):[p];});}
function build(base,next,out,keyPath){
 const asar=require('@electron/asar');const old=JSON.parse(asar.extractFile(path.join(base,'resources/app.asar'),'BUILD-INFO.json')),info=JSON.parse(asar.extractFile(path.join(next,'resources/app.asar'),'BUILD-INFO.json'));
 const oldPkg=JSON.parse(asar.extractFile(path.join(base,'resources/app.asar'),'package.json')),pkg=JSON.parse(asar.extractFile(path.join(next,'resources/app.asar'),'package.json'));
 const files=[],payload={};for(const p of new Set([...walk(base),...walk(next)])){
  const a=fs.existsSync(path.join(base,p))?fs.readFileSync(path.join(base,p)):null,b=fs.existsSync(path.join(next,p))?fs.readFileSync(path.join(next,p)):null;
  if((a&&hash(a))===(b&&hash(b)))continue;
  if(!allowed(p))throw Error('Runtime/installer changed; full installer required: '+p);
  files.push({path:p,before:a?hash(a):null,after:b?hash(b):null});if(b)payload[p]=b.toString('base64');
 }
 const name=`Twist-It-GTA-${pkg.version}-from-${oldPkg.version}`;
 const bytes=zlib.gzipSync(Buffer.from(JSON.stringify(payload)),{level:9});
 const manifest={schema:1,from:oldPkg.version,to:pkg.version,baseBuildId:old.buildId,electron:require('../electron-builder.json').electronVersion,payloadName:name+'.twupdate',payloadUrl:`https://github.com/Joshhooger/twist-it-gta/releases/download/v${pkg.version}/${name}.twupdate`,bytes:bytes.length,sha256:hash(bytes),files};
 const signed=JSON.stringify(manifest),key=fs.readFileSync(keyPath);const envelope={signed,signature:crypto.sign(null,Buffer.from(signed),key).toString('base64')};
 const embedded=asar.extractFile(path.join(base,'resources/app.asar'),'update-public-key.pem');require('../app/small-updates.cjs').verify(envelope,embedded,{current:oldPkg.version,buildId:old.buildId,electron:manifest.electron});
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,name+'.twupdate'),bytes);fs.writeFileSync(path.join(out,name+'-update.json'),JSON.stringify(envelope));return {files:files.length,bytes:bytes.length,from:manifest.from,to:manifest.to};
}
module.exports={build};
if(require.main===module){try{if(process.argv.length!==6)throw Error('Usage: node build-small-update.cjs BASE NEXT OUT PRIVATE_KEY_PATH');console.log(JSON.stringify(build(...process.argv.slice(2))));}catch(e){console.error(e.message);process.exitCode=1;}}
