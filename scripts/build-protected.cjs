'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const asar=require('@electron/asar');
const {stageDistributionLegal}=require('./stage-distribution-legal.cjs');
const ROOT=path.resolve(__dirname,'..');
const TEMPLATE=process.env.TWIST_PORTABLE_TEMPLATE||path.join(ROOT,'build/electron-template');
const stamp=process.env.TWIST_BUILD_ID||new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
const OUT=path.join(ROOT,'dist','beta-'+stamp),STAGE=path.join(ROOT,'build','protected-'+stamp),APP=path.join(ROOT,'app');
const PYTHON=path.join(ROOT,'build/tooling/python/python.exe');
const native=path.join(ROOT,'build/native/twist_core.dist');
function write(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data);}
function replace(text,a,b){if(!text.includes(a))throw Error('Build integration anchor missing: '+a.slice(0,100));return text.replace(a,b);}
(async()=>{
 if(fs.existsSync(OUT)||fs.existsSync(STAGE))throw Error('Build identifier already exists; choose a fresh ID.');
 if(!fs.existsSync(path.join(native,'twist-core.exe')))throw Error('Compile the native core first.');
 const nativeSources=JSON.parse(fs.readFileSync(path.join(ROOT,'build/native-source-manifest.json')));
 for(const [name,hash] of Object.entries(nativeSources))if(crypto.createHash('sha256').update(fs.readFileSync(path.join(APP,name))).digest('hex')!==hash)throw Error('Native core is stale; rebuild for '+name);
 cp.execFileSync(PYTHON,[path.join(ROOT,'scripts/check-engine-names.py'),APP],{stdio:'inherit'});
 cp.execFileSync(PYTHON,[path.join(ROOT,'scripts/check-branding.py'),APP],{stdio:'inherit'});
 fs.mkdirSync(STAGE,{recursive:true});
 const excluded=new Set(['README.md','smoke.cjs','planner-tests.cjs','runner-tests.cjs','mission-validation.json','validation-report.json']);
 for(const entry of fs.readdirSync(APP,{withFileTypes:true})){
  if(excluded.has(entry.name)||entry.name==='python'||entry.name==='__pycache__'||entry.name.endsWith('.py'))continue;
  fs.cpSync(path.join(APP,entry.name),path.join(STAGE,entry.name),{recursive:true});
 }
 let engine=fs.readFileSync(path.join(STAGE,'engine.cjs'),'utf8');
 engine=replace(engine,"spawn(path.join(__dirname,'python/python.exe'),[path.join(__dirname,'backend.py')],{windowsHide:true})","spawn(path.join(process.resourcesPath,'core','twist-core.exe'),[],{windowsHide:true})");
 write(path.join(STAGE,'engine.cjs'),engine);
 let transfer=fs.readFileSync(path.join(STAGE,'console-transfer.cjs'),'utf8');
 transfer=replace(transfer,"this.spawn(i.python,args,{cwd:this.root,windowsHide:true,env:{...process.env,PYTHONPATH:i.resources}})","this.spawn(args[0]==='--twist-native-console'?path.join(process.resourcesPath,'core','twist-core.exe'):i.python,args[0]==='--twist-native-console'?['--console']:args,{cwd:this.root,windowsHide:true,env:{...process.env,PYTHONPATH:i.resources}})");
 transfer=replace(transfer,"[path.join(__dirname,'console-transfer.py')]","['--twist-native-console']");
 write(path.join(STAGE,'console-transfer.cjs'),transfer);
 let main=fs.readFileSync(path.join(STAGE,'main.cjs'),'utf8');
 main=replace(main,"exports:'C:/TwistIt/Uploads'","exports:path.join(app.getPath('downloads'),'Twist It GTA Exports')");
 main=replace(main,'contextIsolation:true,nodeIntegration:false,sandbox:true','contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:!!process.env.TWIST_GTA_TEST_DIR');
 write(path.join(STAGE,'main.cjs'),main);
 const bundle=fs.readFileSync(path.join(APP,'cars/native/native-street.bundle.js'),'utf8');
 const labels=bundle.match(/W2N=(\{[^}]*\})/);if(!labels)throw Error('Standout labels were not found; refusing to lose names.');
 const labelData=JSON.parse(labels[1]);if(Object.keys(labelData).length<10)throw Error('Incomplete Standout labels.');
 write(path.join(STAGE,'cars/native/standout-labels.json'),JSON.stringify(labelData));
 cp.execFileSync(PYTHON,[path.join(ROOT,'scripts/check-engine-names.py'),STAGE],{stdio:'inherit'});
 // Runtime uses the bundled car engine; readable ESM sources are build inputs only.
 for(const name of fs.readdirSync(path.join(STAGE,'cars/native')))if(name.endsWith('.mjs'))fs.unlinkSync(path.join(STAGE,'cars/native',name));
 let count=0;
 function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
 for(const file of walk(STAGE).filter(f=>/\.(?:cjs|js)$/.test(f))){
  count++;console.log('Packaged readable JavaScript:',path.relative(STAGE,file));
 }
 const sourceHash=crypto.createHash('sha256').update(fs.readFileSync(path.join(APP,'engine.cjs'))).digest('hex');
 write(path.join(STAGE,'BUILD-INFO.json'),JSON.stringify({version:JSON.parse(fs.readFileSync(path.join(APP,'package.json'))).version,releaseLabel:JSON.parse(fs.readFileSync(path.join(APP,'package.json'))).version,channel:'release',buildId:stamp,editingCore:'Nuitka native compiled',interface:'readable JavaScript',obfuscated:false,javascriptFiles:count,sourceEngineSha256:sourceHash,signed:false},null,2));
 fs.mkdirSync(OUT,{recursive:true});
 for(const e of fs.readdirSync(TEMPLATE,{withFileTypes:true}))if(e.name!=='resources')fs.cpSync(path.join(TEMPLATE,e.name),path.join(OUT,e.name),{recursive:true});
 fs.mkdirSync(path.join(OUT,'resources'),{recursive:true});
 fs.cpSync(native,path.join(OUT,'resources/core'),{recursive:true});
 const licenceRoot=path.join(OUT,'Third-party licences');
 fs.mkdirSync(licenceRoot,{recursive:true});
 fs.copyFileSync(path.join(ROOT,'build/tooling/python/LICENSE.txt'),path.join(licenceRoot,'Python.txt'));
 fs.copyFileSync(path.join(ROOT,'build/tooling/python/Lib/site-packages/nuitka-4.4.dist-info/licenses/LICENSE-RUNTIME.txt'),path.join(licenceRoot,'Nuitka-runtime.txt'));
 fs.copyFileSync(path.join(APP,'cars/THIRD_PARTY_NOTICES.md'),path.join(licenceRoot,'Vehicle-notices.md'));
 fs.copyFileSync(path.join(APP,'assets/mod-names-LICENSE.txt'),path.join(licenceRoot,'Hash-database-MIT.txt'));
 const sourceInfo=stageDistributionLegal(ROOT,OUT);
 const buildInfo=JSON.parse(fs.readFileSync(path.join(STAGE,'BUILD-INFO.json')));buildInfo.sourceCommit=sourceInfo.commit;buildInfo.license='GPL-3.0-only; see NOTICE';write(path.join(STAGE,'BUILD-INFO.json'),JSON.stringify(buildInfo,null,2));
 await asar.createPackage(STAGE,path.join(OUT,'resources/app.asar'));
 const archiveFiles=asar.listPackage(path.join(OUT,'resources/app.asar'));
 if(archiveFiles.some(f=>/\.(py|pyc|mjs|map)$/.test(f)||/node_modules|__pycache__/.test(f)))throw Error('Unexpected build intermediate in application archive.');
 for(const f of walk(path.join(OUT,'resources/core')))if(/\.(py|pyc|c|h|map)$/.test(f))throw Error('Unexpected build intermediate in native core: '+path.basename(f));
 const report={buildId:stamp,portable:OUT,staging:STAGE,javascriptFiles:count,standoutLabels:Object.keys(labelData).length};
 write(path.join(ROOT,'build/latest-protected-build.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
