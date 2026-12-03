(()=>{
 const panel=document.createElement('section');panel.id='preparationStatus';panel.className='card';panel.hidden=true;
 panel.innerHTML='<h2>Preparing your save</h2><p id="preparationMessage" role="status"></p><p>Your original is safe. The editor will open when decryption finishes.</p><button id="preparationCheck">Check status now</button> <button id="preparationStop" class="quiet">Stop waiting</button> <button id="preparationSupport" class="quiet">Troubleshooting / Export logs</button>';
 document.querySelector('#loaded .context').after(panel);
 document.getElementById('preparationCheck').onclick=()=>pollJobs(true);
 document.getElementById('preparationSupport').onclick=()=>window.twistSupport.open();
 window.twistStopWaiting=async()=>{const s=active(),j=s?.jobs.at(-1);if(!j)return;return act(async()=>{const result=await api('stopWaiting',{id:s.id,token:j.stopToken});if(result){pendingPlan=null;pendingMission=null;}return result;},'Stopped waiting here. The server job may still run; retry only if support advised it.');};
 document.getElementById('preparationStop').onclick=()=>window.twistStopWaiting();
 const finishStop=document.createElement('button');finishStop.id='stopJobWaiting';finishStop.className='quiet';finishStop.textContent='Stop waiting';finishStop.hidden=true;document.getElementById('checkJob').after(finishStop);finishStop.onclick=()=>window.twistStopWaiting();
 let preparingId=null;
 const previous=render;render=function(){previous();const s=active(),j=s?.jobs.at(-1);const canStop=!!j&&!j.ready&&!['failed','rejected','abandoned'].includes(j.status);finishStop.hidden=!canStop;finishStop.disabled=!j?.canStopWaiting;document.getElementById('preparationStop').disabled=!j?.canStopWaiting;const waiting=j?.operation==='decrypt'&&!j.ready&&!['failed','rejected','abandoned'].includes(j.status);document.getElementById('loaded').classList.toggle('preparing',!!waiting);panel.hidden=!waiting;if(waiting){preparingId=s.id;document.getElementById('preparationMessage').textContent=window.twistJobText(j);document.getElementById('fileState').textContent='Preparing save — editing not ready';}else if(preparingId===s?.id&&s?.format==='decoded'){preparingId=null;showTab('money');}};
 render();
})();
