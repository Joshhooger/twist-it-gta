'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),BUILD=path.join(ROOT,'build'),info=require('../build/latest-protected-build.json'),pause=ms=>new Promise(r=>setTimeout(r,ms));let child,ws;
(async()=>{
 const root=fs.mkdtempSync(path.join(BUILD,'cloud-repair-ui-')),config=path.join(root,'config.ini');fs.writeFileSync(config,'output='+path.join(root,'library')+'\n');
 child=cp.spawn(path.join(info.portable,'Twist It GTA.exe'),['--disable-gpu','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=49427','--remote-debugging-address=127.0.0.1'],{windowsHide:true,stdio:'ignore',env:{...process.env,TWIST_GTA_TEST_DIR:path.join(root,'profile'),GARLIC_TRANSFER_CONFIG:config}});
 let page;for(let i=0;i<100;i++){await pause(300);try{page=(await(await fetch('http://127.0.0.1:49427/json/list')).json()).find(p=>p.url.includes('index.html'));if(page)break;}catch{}}
 assert(page);ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);m.error||m.result?.exceptionDetails?p.reject(Error(JSON.stringify(m.error||m.result.exceptionDetails))):p.resolve(m.result);};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error(method+' timeout'));},method==='Page.captureScreenshot'?8000:120000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});const ev=async expression=>(await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
 await command('Runtime.enable');for(let i=0;i<100;i++){if(await ev("document.readyState==='complete'&&!!document.getElementById('openLegalNotices')"))break;await pause(200);}
 const report=await ev(`(async()=>{
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());
 const id='11111111-1111-4111-8111-111111111111',target='2222222222222222';
 const test={id,name:'Cloud repair UI test.zip',revision:0,format:'encrypted',history:[],jobs:[],hasMetadata:false,summary:{files:1,encrypted_containers:1,encrypted_names:['sdimg_SAVEDATASARC0000'],saves:[],accounts:[]}};
 sessions.set(id,test);choose(id);await new Promise(r=>setTimeout(r,100));const importShortcutAvailable=!!$('encryptedImportRepair');$('encryptedImportDialog').dataset.session=id;$('encryptedImportRepair').onclick();showTab('finish');$('customAccount').value='';$('account').value='';buttonState();
 const requiresPlayer=$('fixCloudSave').disabled;$('customAccount').value=target;buttonState();
 if($('fixCloudSave').disabled)throw Error('Repair button not enabled');
 const originalApi=api,calls=[];api=async function(op,q){if(op==='repairCloud'){calls.push(q);return {...test,jobs:[{id:'repair-test',operation:'cloudrepair',phase:'decrypting',status:'processing',ready:false,started:new Date().toISOString()}]};}if(op==='poll'&&q.id===id)return active();return originalApi(op,q);};
 await $('fixCloudSave').onclick();
 const oneClickStarted=calls.length===1&&calls[0].account===target&&calls[0].revision===0;
 const openingShown=$('cloudRepairStatus').textContent.includes('Opening your save');
 const controlsLocked=$('fixCloudSave').disabled&&$('account').disabled&&$('customAccount').disabled;
 setSession({...active(),jobs:[{...active().jobs[0],phase:'encrypting'}]});
 const encryptionShown=$('cloudRepairStatus').textContent.includes('encrypting');
 setSession({...active(),revision:1,finishedOutput:true,signedAccount:target,history:[{label:'Fixed cloud save'}],jobs:[{...active().jobs[0],phase:'complete',status:'done',ready:true}]});
 const completionShown=$('cloudRepairStatus').textContent.includes('Checked and encrypted')&&!$('customAccount').disabled;
 const friendlyLabel=$('jobs').textContent.includes('Fix cloud download');
 if($('coachSkip'))$('coachSkip').click();document.querySelectorAll('dialog[open]').forEach(d=>d.close());
 return {importShortcutAvailable,requiresPlayer,oneClickStarted,openingShown,controlsLocked,encryptionShown,completionShown,friendlyLabel};})()`);
 for(const [key,value] of Object.entries(report))assert(value,key);
 const widths=[];for(const width of [1400,1050]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'Overflow');widths.push(width);}
 let screenshot=false;try{const shot=await command('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(BUILD,'cloud-repair-ui.png'),Buffer.from(shot.data,'base64'));screenshot=true;}catch(e){console.warn('Screenshot unavailable: '+e.message);}
 assert.deepEqual(errors,[]);const final={buildId:info.buildId,...report,widthsWithoutOverflow:widths,rendererErrors:errors,screenshot,networkJobs:0};fs.writeFileSync(path.join(BUILD,'inventory-cloud-repair-ui-report.json'),JSON.stringify(final,null,2));console.log(final);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});});
