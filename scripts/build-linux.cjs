'use strict';
// Readable Linux x64 distribution with isolated built-in transfer runtime.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const {stageDistributionLegal}=require('./stage-distribution-legal.cjs');
const ROOT=path.resolve(__dirname,'..'),STAGE=path.join(ROOT,'build/linux-app'),BACKEND=path.join(ROOT,'build/linux-backend');
if(process.platform!=='linux')throw Error('Run this builder on Linux.');
function patch(file,a,b){const p=path.join(STAGE,file),s=fs.readFileSync(p,'utf8');if(!s.includes(a))throw Error('Missing Linux integration anchor: '+file);fs.writeFileSync(p,s.replace(a,b));}
for(const dir of [STAGE,BACKEND]){fs.mkdirSync(dir,{recursive:true});if(fs.readdirSync(dir).length)throw Error('Use a fresh build folder; preserve previous builds.');}
const excluded=new Set(['vendor','README.md','smoke.cjs','planner-tests.cjs','runner-tests.cjs','mission-validation.json','validation-report.json','python','__pycache__']);
for(const e of fs.readdirSync(path.join(ROOT,'app'),{withFileTypes:true})){
 if(excluded.has(e.name))continue;
 if(e.name.endsWith('.py'))fs.copyFileSync(path.join(ROOT,'app',e.name),path.join(BACKEND,e.name));
 else fs.cpSync(path.join(ROOT,'app',e.name),path.join(STAGE,e.name),{recursive:true});
 if(e.name.endsWith('.json'))fs.copyFileSync(path.join(ROOT,'app',e.name),path.join(BACKEND,e.name));
}
for(const name of ['assets/save-icon.png','cars/game-vehicle-roster.json']){const dest=path.join(BACKEND,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(ROOT,'app',name),dest);}
patch('engine.cjs',"spawn(path.join(__dirname,'python/python.exe'),[path.join(__dirname,'backend.py')],{windowsHide:true})","spawn(path.join(process.resourcesPath,'garlic/python/bin/python3'),[path.join(process.resourcesPath,'backend/backend.py')],{windowsHide:true,env:{...process.env,PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'}})");
patch('main.cjs',"exports:'C:/TwistIt/Uploads'","exports:path.join(app.getPath('downloads'),'Twist It GTA Exports')");
patch('main.cjs','contextIsolation:true,nodeIntegration:false,sandbox:true','contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:!!process.env.TWIST_GTA_TEST_DIR');
patch('console-transfer.cjs',"path.join(__dirname,'console-transfer.py')","path.join(process.resourcesPath,'backend/console-transfer.py')");
patch('transfer-paths.cjs','base=process.env.LOCALAPPDATA',"base=process.env.XDG_CACHE_HOME||path.join(require('os').homedir(),'.cache')");

// Platform-specific release downloads: Linux offers the installer and keeps Windows patch manifests out.
patch('release-updates.cjs', '/^Twist-It-GTA-[A-Za-z0-9._-]*Setup\\.exe$/i', '/^Twist-It-GTA-[A-Za-z0-9._-]*Linux-(?:x64|x86_64|amd64)\\.deb$/i');
patch('release-updates.cjs', 'const asset=(Array.isArray', "const linuxAssetPattern=process.env.APPIMAGE?/^Twist-It-GTA-[A-Za-z0-9._-]*Linux-(?:x64|x86_64)\\.AppImage$/i:/^Twist-It-GTA-[A-Za-z0-9._-]*Linux-(?:x64|x86_64|amd64)\\.deb$/i;const asset=(Array.isArray");
patch('release-updates.cjs', '/^Twist-It-GTA-[A-Za-z0-9._-]*Linux-(?:x64|x86_64|amd64)\\.deb$/i.test(a.name)', 'linuxAssetPattern.test(a.name)');
patch('release-updates.cjs', 'const patch=(release.assets||[]).find(', 'const patch=null;const ignoredWindowsPatch=(release.assets||[]).find(');
patch('release-updates.cjs', 'No newer Windows installer is available.', 'No newer Linux installer is available.');
{
 const file=path.join(STAGE,'release-updates-ui.js');
 const text=fs.readFileSync(file,'utf8').replaceAll('Windows release','Linux release').replaceAll('full installer','Linux installer').replaceAll('Full installer','Linux installer').replaceAll('the installer','the installer').replaceAll('run it to update','replace your previous installation and run the new installer to update');
 fs.writeFileSync(file,text);
}

const version=JSON.parse(fs.readFileSync(path.join(ROOT,'app/package.json'),'utf8')).version;
fs.writeFileSync(path.join(STAGE,'BUILD-INFO.json'),JSON.stringify({version,releaseLabel:version+' Linux',platform:'linux',arch:'x64',obfuscated:false,consoleTransfers:'Built-in GarlicTransfer',buildId:process.env.TWIST_BUILD_ID||new Date().toISOString()},null,2));
cp.execFileSync('python3',[path.join(ROOT,'scripts/check-engine-names.py'),STAGE],{stdio:'inherit'});
cp.execFileSync('python3',[path.join(ROOT,'scripts/check-branding.py'),path.join(ROOT,'app')],{stdio:'inherit'});
const source=stageDistributionLegal(ROOT,STAGE);
require('./stage-linux-runtime.cjs').stageLinuxRuntime(ROOT);
const info=JSON.parse(fs.readFileSync(path.join(STAGE,'BUILD-INFO.json'),'utf8'));info.sourceCommit=source.commit;info.license='GPL-3.0-only; see NOTICE';fs.writeFileSync(path.join(STAGE,'BUILD-INFO.json'),JSON.stringify(info,null,2));
console.log('Linux application, corresponding source and readable Python backend staged.');
