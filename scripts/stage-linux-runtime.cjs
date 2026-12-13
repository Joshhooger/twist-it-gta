'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
function stageLinuxRuntime(root){
 if(process.platform!=='linux'||process.arch!=='x64')throw Error('Linux x64 build required');
 const out=path.join(root,'build/linux-resources');fs.mkdirSync(out,{recursive:true});
 function copyPinned(src,dest){const meta=JSON.parse(fs.readFileSync(path.join(src,'UPSTREAM.json')));for(const [name,digest] of Object.entries(meta.files)){const input=path.resolve(src,name),target=path.resolve(dest,name);if(!input.startsWith(src+path.sep)||!target.startsWith(dest+path.sep))throw Error('Unsafe source path');const b=fs.readFileSync(input);if(crypto.createHash('sha256').update(b).digest('hex')!==digest)throw Error('Upstream file changed: '+name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b);}fs.copyFileSync(path.join(src,'UPSTREAM.json'),path.join(dest,'UPSTREAM.json'));}
 const garlic=path.join(out,'garlic');copyPinned(path.join(root,'vendor/garlic-transfer'),garlic);
 const sg=path.join(out,'save-options');copyPinned(path.join(root,'app/vendor/save-garage'),sg);fs.copyFileSync(path.join(root,'app/vendor/save-garage/twist_worker.py'),path.join(sg,'twist_worker.py'));
 const runtime=path.join(root,'build/linux-python/python');if(!fs.existsSync(path.join(runtime,'bin/python3')))throw Error('Run scripts/prepare-linux-python.py first');
 fs.cpSync(runtime,path.join(garlic,'python'),{recursive:true,dereference:true});
 // The wrapper retains dependency lookup when transfer launches override PYTHONPATH.
 const bin=path.join(garlic,'python/bin');fs.renameSync(path.join(bin,'python3'),path.join(bin,'python3-real'));
 fs.writeFileSync(path.join(bin,'python3'),'#!/bin/sh\nHERE="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"\nexport PYTHONDONTWRITEBYTECODE=1\nexec "$HERE/python3-real" -B "$@"\n',{mode:0o755});
 const files={};function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())scan(p);else if(e.isFile())files[path.relative(out,p)]=crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');}}scan(out);
 fs.writeFileSync(path.join(out,'RUNTIME-LINUX.json'),JSON.stringify({platform:'linux',arch:'x64',python:'3.12.16',files},null,2));
 cp.execFileSync(path.join(bin,'python3'),['-B','-c','import cryptography,psutil,lz4.block;print("Linux runtime dependencies OK")'],{stdio:'inherit'});
}
module.exports={stageLinuxRuntime};

