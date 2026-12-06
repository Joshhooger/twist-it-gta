'use strict';
// Runs the packaged Electron main process with an isolated profile, never the real workspace.
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert');
const info=JSON.parse(fs.readFileSync(process.argv[2]||'build/latest-protected-build.json'));const pause=ms=>new Promise(r=>setTimeout(r,ms));let child,ws;
(async()=>{
 const profile=fs.mkdtempSync(path.resolve('build/electron-updater-check-'));
 child=cp.spawn(path.join(info.portable,'Twist It GTA.exe'),['--inspect=49430','--disable-gpu'],{windowsHide:true,stdio:'ignore',env:{...process.env,TWIST_GTA_TEST_DIR:profile}});
 let page;for(let i=0;i<80;i++){await pause(200);try{page=(await(await fetch('http://127.0.0.1:49430/json/list')).json())[0];if(page)break;}catch{}}assert(page);
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});const result=new Promise(r=>ws.onmessage=e=>r(JSON.parse(e.data)));
 ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:`(()=>{const req=process.mainModule.require.bind(process.mainModule),fs=req('fs'),disk=req('original-fs'),path=req('path'),crypto=req('crypto'),archive=path.join(process.resourcesPath,'app.asar'),U=req(path.join(archive,'small-updates.cjs'));const digest=crypto.createHash('sha256').update(disk.readFileSync(archive)).digest('hex');U.checkBase(path.dirname(process.execPath),{files:[{path:'resources/app.asar',before:digest}]});return {rawArchiveChecked:true,embeddedPublicKeyReadable:fs.readFileSync(path.join(archive,'update-public-key.pem'),'utf8').includes('PUBLIC KEY'),electron:process.versions.electron};})()`,returnByValue:true}}));
 const response=await result;if(response.result.exceptionDetails)throw Error(JSON.stringify(response.result.exceptionDetails));assert(response.result.result.value.rawArchiveChecked);assert(response.result.result.value.embeddedPublicKeyReadable);console.log(JSON.stringify(response.result.result.value));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();child?.kill();});
