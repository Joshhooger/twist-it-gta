'use strict';
// Readable Linux editor package. Console transfers stay in GarlicTransfer.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const {stageDistributionLegal}=require('./stage-distribution-legal.cjs');
const ROOT=path.resolve(__dirname,'..'),STAGE=path.join(ROOT,'build/linux-app'),BACKEND=path.join(ROOT,'build/linux-backend');
if(process.platform!=='linux')throw Error('Run this builder on Linux.');
function patch(file,a,b){const p=path.join(STAGE,file),s=fs.readFileSync(p,'utf8');if(!s.includes(a))throw Error('Missing Linux integration anchor: '+file);fs.writeFileSync(p,s.replace(a,b));}
for(const dir of [STAGE,BACKEND]){fs.mkdirSync(dir,{recursive:true});if(fs.readdirSync(dir).length)throw Error('Use a fresh build folder; preserve previous builds.');}
const excluded=new Set(['README.md','smoke.cjs','planner-tests.cjs','runner-tests.cjs','mission-validation.json','validation-report.json','python','__pycache__']);
for(const e of fs.readdirSync(path.join(ROOT,'app'),{withFileTypes:true})){
 if(excluded.has(e.name))continue;
 if(e.name.endsWith('.py'))fs.copyFileSync(path.join(ROOT,'app',e.name),path.join(BACKEND,e.name));
 else fs.cpSync(path.join(ROOT,'app',e.name),path.join(STAGE,e.name),{recursive:true});
 if(e.name.endsWith('.json'))fs.copyFileSync(path.join(ROOT,'app',e.name),path.join(BACKEND,e.name));
}
for(const name of ['assets/save-icon.png','cars/game-vehicle-roster.json']){const dest=path.join(BACKEND,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(ROOT,'app',name),dest);}
patch('engine.cjs',"spawn(path.join(__dirname,'python/python.exe'),[path.join(__dirname,'backend.py')],{windowsHide:true})","spawn(process.env.TWIST_PYTHON||'python3',[path.join(process.resourcesPath,'backend/backend.py')],{windowsHide:true,env:{...process.env,PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'}})");
patch('main.cjs',"exports:'C:/TwistIt/Uploads'","exports:path.join(app.getPath('downloads'),'Twist It GTA Exports')");
patch('main.cjs','contextIsolation:true,nodeIntegration:false,sandbox:true','contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:!!process.env.TWIST_GTA_TEST_DIR');
patch('console-transfer.cjs',' installed(){'," installed(){\n  throw Error('Linux editor edition: download and transfer saves in GarlicTransfer. Open the exported ZIP here; save an encrypted copy to import back there.');");
patch('transfer-paths.cjs','base=process.env.LOCALAPPDATA',"base=process.env.XDG_CACHE_HOME||path.join(require('os').homedir(),'.cache')");
patch('index.html','</body>','<script src="linux-editor-ui.js"></script></body>');
fs.copyFileSync(path.join(ROOT,'scripts/linux-editor-ui.js'),path.join(STAGE,'linux-editor-ui.js'));
fs.writeFileSync(path.join(STAGE,'BUILD-INFO.json'),JSON.stringify({version:'2.2.0',releaseLabel:'2.2 Linux editor',platform:'linux',arch:'x64',obfuscated:false,consoleTransfers:'Use GarlicTransfer separately',buildId:process.env.TWIST_BUILD_ID||new Date().toISOString()},null,2));
cp.execFileSync('python3',[path.join(ROOT,'scripts/check-engine-names.py'),STAGE],{stdio:'inherit'});
cp.execFileSync('python3',[path.join(ROOT,'scripts/check-branding.py'),path.join(ROOT,'app')],{stdio:'inherit'});
stageDistributionLegal(ROOT,STAGE);
console.log('Linux application, corresponding source and readable Python backend staged.');
