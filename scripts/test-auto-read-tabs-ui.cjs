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
 const calls=[];const previousApi=api;api=async function(op,q){calls.push({op,kind:q?.kind,member:q?.member});return previousApi(op,q);};
 const wait=async predicate=>{for(let i=0;i<900;i++){if(predicate()&&!busy){await new Promise(r=>setTimeout(r,100));if(predicate()&&!busy)return;}await new Promise(r=>setTimeout(r,100));}throw Error('Automatic reader timed out');};
 const had=(op,kind)=>calls.some(c=>c.op===op&&(!kind||c.kind===kind));
 const rev=active().revision,history=active().history.length;
 showTab('clothing');document.getElementById('prebuiltOutfitsTab').click();await wait(()=>document.querySelectorAll('#prebuiltOutfitsRows button').length>0);
 const outfitsAutomatic=had('portRead','outfitlibrary');
 document.getElementById('clothingItemsTab').click();await wait(()=>document.querySelectorAll('#catalogueRows input').length>0);const catalogueAutomatic=had('clothingCatalogRead');
 document.getElementById('looksTab').click();await wait(()=>document.getElementById('looksLucia').options.length>1);const looksAutomatic=had('portRead','looks');
 showTab('weapons');await wait(()=>had('ammoRead')&&had('weaponMods')&&had('weaponsRemoveRead')&&had('portRead','gunfinishes'));await new Promise(r=>setTimeout(r,200));await wait(()=>!busy);
 const weaponsAutomatic=had('ammoRead')&&had('weaponMods');
 showTab('player');await wait(()=>had('levelsRead')&&had('bodyRead')&&had('portRead','charextras'));
 const playerAutomatic=had('levelsRead')&&had('bodyRead');
 showTab('cars');window.twistFocusedSections.vehicles('experiments');await wait(()=>had('portRead','carcare'));const vehicleFixesAutomatic=had('portRead','carcare');
 showTab('map');await wait(()=>had('extrasRead'));const worldAutomatic=had('extrasRead');
 showTab('progress');await wait(()=>had('progressRead'));const progressAutomatic=had('progressRead');
 showTab('stats');await wait(()=>had('statsList'));const statsAutomatic=had('statsList');

 const count=calls.length;showTab('clothing');document.getElementById('prebuiltOutfitsTab').click();await new Promise(r=>setTimeout(r,300));const cachedRevisit=calls.length===count;
 const next=active().summary.saves.find(x=>x.member!==member&&!x.error);if(!next)throw Error('Fixture needs another slot');document.getElementById('slot').value=next.member;document.getElementById('slot').dispatchEvent(new Event('change'));await wait(()=>calls.slice(count).some(c=>c.op==='portRead'&&c.kind==='outfitlibrary'&&c.member===next.member));
 const slotReload=calls.slice(count).some(c=>c.kind==='outfitlibrary'&&c.member===next.member);
 const noEdits=active().revision===rev&&active().history.length===history&&!calls.some(c=>c.op==='portSet');
 return {outfitsAutomatic,catalogueAutomatic,looksAutomatic,weaponsAutomatic,playerAutomatic,vehicleFixesAutomatic,worldAutomatic,progressAutomatic,statsAutomatic,cachedRevisit,slotReload,noEdits};})()`);
 for(const [key,value] of Object.entries(report))assert(value,key);
 const widths=[];for(const width of [1400,1050]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'Overflow');widths.push(width);}
 let screenshot=false;try{const shot=await command('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(BUILD,'auto-read-tabs-ui.png'),Buffer.from(shot.data,'base64'));screenshot=true;}catch(e){console.warn('Screenshot unavailable: '+e.message);}
 assert.deepEqual(errors,[]);const final={buildId:info.buildId,...report,widthsWithoutOverflow:widths,rendererErrors:errors,screenshot,networkJobs:0};fs.writeFileSync(path.join(BUILD,'auto-read-tabs-ui-report.json'),JSON.stringify(final,null,2));console.log(final);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});});
