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
 const r=await gta.run('open',{files:[${JSON.stringify(fixture.zip)}]});if(!r.ok)throw Error(r.error);const s=r.data[0];sessions.set(s.id,s);choose(s.id);member=${JSON.stringify(fixture.member)};render();document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('coachSkip')?.click();
 const reads=[];const previousApi=api;api=async function(op,q){if(op==='portRead')reads.push(q.kind);return previousApi(op,q);};const revision=active().revision,history=active().history.length;
 const wait=async test=>{for(let i=0;i<600;i++){if(test()&&!busy)return;await new Promise(r=>setTimeout(r,100));}throw Error('Progress section failed to load');};
 showTab('progress');await wait(()=>document.getElementById('progressList').children.length>0);
 const nav=document.getElementById('progressSections'),tabs=[...nav.querySelectorAll('button')];
 const headings=tabs.map(b=>b.textContent).join('|')==='Checklist|Complete activities|Compendium';
 const check=()=>document.getElementById('progressList').closest('.card'),acts=()=>document.getElementById('loadCompletion').closest('.card'),comp=()=>document.getElementById('loadCompendium').closest('.card');
 const checklistOnly=!check().hidden&&acts().hidden&&comp().hidden;
 const onlyVisibleReads=reads.length===0;
 nav.querySelector('[data-progress-section="activities"]').click();await wait(()=>document.querySelectorAll('#completionList input[data-line]').length>0);
 const activitiesReady=check().hidden&&!acts().hidden&&comp().hidden&&reads.includes('completion');
 nav.querySelector('[data-progress-section="compendium"]').click();await wait(()=>document.getElementById('compendiumTiles').children.length===3);
 const compendiumReady=check().hidden&&acts().hidden&&!comp().hidden&&reads.includes('compendium');
 const noEdits=active().revision===revision&&active().history.length===history;
 document.getElementById('pane-progress').scrollIntoView({block:'start'});
 const easyToFind=nav.getBoundingClientRect().top<450;
 return {headings,checklistOnly,onlyVisibleReads,activitiesReady,compendiumReady,easyToFind,noEdits};})()`);
 for(const [key,value] of Object.entries(report))assert(value,key);
 const widths=[];for(const width of [1400,1050]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'Overflow');widths.push(width);}
 let screenshot=false;try{const shot=await command('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(BUILD,'progress-sections-ui.png'),Buffer.from(shot.data,'base64'));screenshot=true;}catch(e){console.warn('Screenshot unavailable: '+e.message);}
 assert.deepEqual(errors,[]);const final={buildId:info.buildId,...report,widthsWithoutOverflow:widths,rendererErrors:errors,screenshot,networkJobs:0};fs.writeFileSync(path.join(BUILD,'progress-sections-ui-report.json'),JSON.stringify(final,null,2));console.log(final);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});});
