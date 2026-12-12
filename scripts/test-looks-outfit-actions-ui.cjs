'use strict';
const fixture={zip:process.argv[3],member:process.argv[4]};
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),BUILD=path.join(ROOT,'build'),info={portable:path.dirname(process.argv[2]),buildId:path.basename(path.dirname(process.argv[2]))},pause=ms=>new Promise(r=>setTimeout(r,ms));let child,ws;
(async()=>{
 const probe=require('net').createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const debugPort=probe.address().port;await new Promise(r=>probe.close(r));
 const root=fs.mkdtempSync(path.join(BUILD,'cloud-repair-ui-')),config=path.join(root,'config.ini');fs.writeFileSync(config,'output='+path.join(root,'library')+'\n');
 child=cp.spawn(path.join(info.portable,'Twist It GTA.exe'),['--disable-gpu','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port='+debugPort,'--remote-debugging-address=127.0.0.1'],{windowsHide:true,stdio:'ignore',env:{...process.env,TWIST_GTA_TEST_DIR:path.join(root,'profile'),GARLIC_TRANSFER_CONFIG:config}});
 let page;for(let i=0;i<100;i++){await pause(300);try{page=(await(await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json()).find(p=>p.url.includes('index.html'));if(page)break;}catch{}}
 assert(page);ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);m.error||m.result?.exceptionDetails?p.reject(Error(JSON.stringify(m.error||m.result.exceptionDetails))):p.resolve(m.result);};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error(method+' timeout'));},method==='Page.captureScreenshot'?8000:120000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});const ev=async expression=>(await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
 await command('Runtime.enable');for(let i=0;i<100;i++){if(await ev("document.readyState==='complete'&&!!document.getElementById('openLegalNotices')"))break;await pause(200);}
 const report=await ev(`(async()=>{
 const r=await gta.run('open',{files:[${JSON.stringify(fixture.zip)}]});if(!r.ok)throw Error(r.error);const s=r.data[0];sessions.set(s.id,s);choose(s.id);member=${JSON.stringify(fixture.member)};render();document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('coachSkip')?.click();
 const wait=async predicate=>{for(let i=0;i<600;i++){if(predicate()&&!busy)return;await new Promise(r=>setTimeout(r,100));}throw Error('UI did not reach expected state');};
 showTab('clothing');document.getElementById('looksTab').click();await wait(()=>document.getElementById('looksLucia').options.length>1);
 const lucia=document.getElementById('looksLucia');lucia.value='vicki';lucia.dispatchEvent(new Event('change'));
 const pendingVisible=document.getElementById('looksReview').textContent.includes('(old)')&&document.getElementById('looksReview').textContent.includes('Vicki')&&document.getElementById('looksReview').textContent.includes('(new)');
 await document.getElementById('loadLooks').onclick();const refreshKeepsChoice=lucia.value==='vicki';
 await document.getElementById('applyLook').onclick();await wait(()=>lucia.options.length>1&&lucia.value==='vicki'&&document.getElementById('looksReview').textContent.startsWith('Applied:'));
 const appliedVisible=document.getElementById('looksReview').textContent.includes('Vicki')&&document.getElementById('applyLook').disabled;
 await document.getElementById('loadLooks').onclick();const appliedSurvivesRefresh=lucia.value==='vicki'&&document.getElementById('looksReview').textContent.startsWith('Applied:');
 let u=await gta.run('undo',{id:activeId});if(!u.ok)throw Error(u.error);setSession(u.data);await wait(()=>lucia.options.length>1);const undoClearsApplied=!document.getElementById('looksReview').textContent.startsWith('Applied:');
 document.getElementById('prebuiltOutfitsTab').click();await wait(()=>document.getElementById('prebuiltOutfitTarget').options.length===11);
 const choices=document.getElementById('prebuiltOutfitTarget');const target=[...choices.options].find(o=>o.value&&!o.disabled);choices.value=target.value;choices.dispatchEvent(new Event('change'));
 const entry=[...document.querySelectorAll('#prebuiltOutfitsRows button')].find(b=>!b.disabled);if(!entry)throw Error('Full wardrobe has no replaceable choices');entry.click();
 const fullWardrobeSelectable=!document.getElementById('addPrebuiltOutfit').disabled&&document.getElementById('addPrebuiltOutfit').textContent==='Replace outfit';
 document.getElementById('addPrebuiltOutfit').click();const overwriteConfirmed=document.getElementById('outfitConfirmApply').closest('dialog').open&&document.getElementById('outfitConfirmText').textContent.includes('slot');
 await document.getElementById('outfitConfirmApply').onclick();await wait(()=>choices.options.length===11&&!choices.disabled&&active().history.length===1);
 choices.value=target.value;choices.dispatchEvent(new Event('change'));document.getElementById('deletePrebuiltOutfit').click();const deleteConfirmed=document.getElementById('outfitConfirmTitle').textContent==='Delete outfit';await document.getElementById('outfitConfirmApply').onclick();await wait(()=>document.getElementById('prebuiltOutfitsSummary').textContent.includes('1 of 10 slots empty'));
 const deleteFreedSlot=active().history.length===2;
 u=await gta.run('undo',{id:activeId});if(!u.ok)throw Error(u.error);setSession(u.data);await wait(()=>document.getElementById('prebuiltOutfitsSummary').textContent.includes('0 of 10 slots empty'));const deleteUndo=active().history.length===1;
 return {pendingVisible,refreshKeepsChoice,appliedVisible,appliedSurvivesRefresh,undoClearsApplied,fullWardrobeSelectable,overwriteConfirmed,deleteConfirmed,deleteFreedSlot,deleteUndo};})()`);
 for(const [key,value] of Object.entries(report))assert(value,key);
 const widths=[];for(const width of [1400,1050]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'Overflow');widths.push(width);}
 let screenshot=false;try{const shot=await command('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(BUILD,'looks-outfit-actions-ui.png'),Buffer.from(shot.data,'base64'));screenshot=true;}catch(e){console.warn('Screenshot unavailable: '+e.message);}
 assert.deepEqual(errors,[]);const final={buildId:info.buildId,...report,widthsWithoutOverflow:widths,rendererErrors:errors,screenshot,networkJobs:0};fs.writeFileSync(path.join(BUILD,'looks-outfit-actions-ui-report.json'),JSON.stringify(final,null,2));console.log(final);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});});
