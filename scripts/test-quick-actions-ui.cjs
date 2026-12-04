'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),BUILD=path.join(ROOT,'build'),info=require('../build/latest-protected-build.json'),pause=ms=>new Promise(r=>setTimeout(r,ms));let child,ws;
(async()=>{
 const root=fs.mkdtempSync(path.join(BUILD,'quick-actions-ui-')),config=path.join(root,'config.ini');fs.writeFileSync(config,'output='+path.join(root,'library')+'\n');
 child=cp.spawn(path.join(info.portable,'Twist It GTA.exe'),['--disable-gpu','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=49426','--remote-debugging-address=127.0.0.1'],{windowsHide:true,stdio:'ignore',env:{...process.env,TWIST_GTA_TEST_DIR:path.join(root,'profile'),GARLIC_TRANSFER_CONFIG:config}});
 let page;for(let i=0;i<100;i++){await pause(300);try{page=(await(await fetch('http://127.0.0.1:49426/json/list')).json()).find(p=>p.url.includes('index.html'));if(page)break;}catch{}}
 assert(page);ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);m.error||m.result?.exceptionDetails?p.reject(Error(JSON.stringify(m.error||m.result.exceptionDetails))):p.resolve(m.result);};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error(method+' timeout'));},method==='Page.captureScreenshot'?8000:120000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});const ev=async expression=>(await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
 await command('Runtime.enable');for(let i=0;i<100;i++){if(await ev("document.readyState==='complete'&&!!document.getElementById('openLegalNotices')"))break;await pause(200);}
 const report=await ev(`(async()=>{
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());
 const opened=await api('open',{files:[${JSON.stringify(process.env.QUICK_ACTIONS_FIXTURE)}]});
 sessions.set(opened[0].id,opened[0]);choose(opened[0].id);
 member=${JSON.stringify(process.env.QUICK_ACTIONS_MEMBER)};render();showTab('player');
 await $('loadCharExtras').onclick();
 const box=$('charExtrasAccept'), buttons=()=>[...$('charExtrasActions').querySelectorAll('button')];
 const named=name=>buttons().find(b=>b.textContent===name);
 box.checked=true;box.onchange();
 if(named('Fill bars').disabled)throw Error('Initial action disabled');
 await named('Fill bars').onclick();
 await new Promise(r=>setTimeout(r,150));
 // Wait for the automatic fresh read, including the busy=false render.
 while(busy)await new Promise(r=>setTimeout(r,100));
 if(!box.checked||named('Fill pocket items').disabled)throw Error('Next action requires checkbox toggle');
 await named('Fill pocket items').onclick();
 await new Promise(r=>setTimeout(r,150));while(busy)await new Promise(r=>setTimeout(r,100));
 if(!box.checked||named('Add all gym memberships').disabled)throw Error('Gym action requires checkbox toggle');
 const consecutiveActionsWithoutRetick=true;
 await act(()=>api('undo',{id:activeId}));await act(()=>api('undo',{id:activeId}));
 await $('loadCharExtras').onclick();
 const history=active().history.length;
 await named('Apply all available').onclick();
 await new Promise(r=>setTimeout(r,150));while(busy)await new Promise(r=>setTimeout(r,100));
 const oneUndo=active().history.length===history+1;
 const combinedComplete=buttons().every(b=>b.disabled)&&box.checked;
 member=active().summary.saves.find(s=>s.member!==member).member;render();
 const slotChangeClearsAcknowledgement=!box.checked&&buttons().every(b=>b.disabled);
 if(!oneUndo||!combinedComplete||!slotChangeClearsAcknowledgement)throw Error('Combined or scope check failed');
 return {consecutiveActionsWithoutRetick,oneUndo,combinedComplete,slotChangeClearsAcknowledgement};})()`);
 for(const [key,value] of Object.entries(report))assert(value,key);
 const widths=[];for(const width of [1400,1050]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'Overflow');widths.push(width);}
 const screenshot=false;
 assert.deepEqual(errors,[]);const final={buildId:info.buildId,...report,widthsWithoutOverflow:widths,rendererErrors:errors,screenshot,networkJobs:0};fs.writeFileSync(path.join(BUILD,'inventory-quick-actions-ui-report.json'),JSON.stringify(final,null,2));console.log(final);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});});
