'use strict';
const fixture={zip:process.argv[3],member:process.argv[4]};
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),BUILD=path.join(ROOT,'build'),info={portable:path.dirname(process.argv[2]),buildId:path.basename(path.dirname(process.argv[2]))},pause=ms=>new Promise(r=>setTimeout(r,ms));let child,ws;
(async()=>{
 const root=fs.mkdtempSync(path.join(BUILD,'cloud-repair-ui-')),config=path.join(root,'config.ini');fs.writeFileSync(config,'output='+path.join(root,'library')+'\n');
 child=cp.spawn(path.join(info.portable,'Twist It GTA.exe'),['--disable-gpu','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=49427','--remote-debugging-address=127.0.0.1'],{windowsHide:true,stdio:'ignore',env:{...process.env,TWIST_GTA_TEST_DIR:path.join(root,'profile'),GARLIC_TRANSFER_CONFIG:config}});
 let page;for(let i=0;i<100;i++){await pause(300);try{page=(await(await fetch('http://127.0.0.1:49427/json/list')).json()).find(p=>p.url.includes('index.html'));if(page)break;}catch{}}
 assert(page);ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);m.error||m.result?.exceptionDetails?p.reject(Error(JSON.stringify(m.error||m.result.exceptionDetails))):p.resolve(m.result);};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error(method+' timeout'));},method==='Page.captureScreenshot'?8000:120000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});const ev=async expression=>(await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
 await command('Runtime.enable');for(let i=0;i<100;i++){if(await ev("document.readyState==='complete'&&!!document.getElementById('openLegalNotices')"))break;await pause(200);}
 const report=await ev(`(async()=>{
 const r=await gta.run('open',{files:[${JSON.stringify(fixture.zip)}]});if(!r.ok)throw Error(r.error);const s=r.data[0];sessions.set(s.id,s);choose(s.id);member=${JSON.stringify(fixture.member)};render();document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('coachSkip')?.click();showTab('player');
 const overview=['loadLevels','loadBody','fillVitals','maxRelationship','lowCriminal'].every(id=>!document.getElementById(id).closest('.card').hidden);
 const nav=[...document.querySelectorAll('#pane-player .section-switcher button')].map(x=>x.textContent);
 if(nav.join('|')!=='Player|Tools|Cheats')throw Error('Player sections not combined');
 showTab('cars');window.twistFocusedSections.vehicles('experiments');await document.getElementById('loadVehicleExtras').onclick();
 const buttons=[...document.querySelectorAll('#vehicleExtrasBody .care-buttons button')];if(buttons.length<2)throw Error('Fixture needs upgrades');
 const before=active().history.length;
 document.getElementById('careSelectAll').click();
 const selectAllWorks=document.querySelectorAll('#vehicleExtrasBody button[aria-pressed="true"]').length===buttons.length;
 document.getElementById('careClearSelection').click();
 const clearWorks=document.getElementById('careSelectionCount').textContent==='0 changes selected';
 buttons[0].click();buttons[1].click();
 const selectableBeforeAck=document.getElementById('careSelectionCount').textContent==='2 changes selected'&&document.getElementById('vehicleExtrasAccept').closest('label').hidden&&active().history.length===before;
 document.getElementById('careReviewSelected').click();
 const reviewed=document.querySelectorAll('#careReviewList li').length===2&&!document.getElementById('careReviewPanel').hidden;
 if(!document.getElementById('vehicleExtrasAccept').closest('label').hidden)throw Error('Repeated backup prompt remains visible');
 const applyEnabled=!document.getElementById('careApplySelected').disabled;await document.getElementById('careApplySelected').onclick();
 const oneUndo=active().history.length===before+1;
 for(let i=0;i<150&&busy;i++)await new Promise(r=>setTimeout(r,100));
 const undo=await gta.run('undo',{id:activeId});if(!undo.ok)throw Error(undo.error);setSession(undo.data);for(let i=0;i<150&&busy;i++)await new Promise(r=>setTimeout(r,100));
 showTab('slots');const canDelete=!document.getElementById('reviewDeleteSlot').disabled;document.getElementById('reviewDeleteSlot').click();const confirmVisible=document.getElementById('confirmDeleteSlot').closest('dialog').open;document.getElementById('cancelDeleteSlot').click();
 showTab('player');return {overview,selectAllWorks,clearWorks,selectableBeforeAck,reviewed,applyEnabled,oneUndo,canDelete,confirmVisible};})()`);
 for(const [key,value] of Object.entries(report))assert(value,key);
 const widths=[];for(const width of [1400,1050]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'Overflow');widths.push(width);}
 let screenshot=false;try{const shot=await command('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(BUILD,'player-vehicle-workflow-ui.png'),Buffer.from(shot.data,'base64'));screenshot=true;}catch(e){console.warn('Screenshot unavailable: '+e.message);}
 assert.deepEqual(errors,[]);const final={buildId:info.buildId,...report,widthsWithoutOverflow:widths,rendererErrors:errors,screenshot,networkJobs:0};fs.writeFileSync(path.join(BUILD,'player-vehicle-workflow-ui-report.json'),JSON.stringify(final,null,2));console.log(final);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});});
