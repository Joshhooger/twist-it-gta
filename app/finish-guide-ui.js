(()=>{
 const guide=document.createElement('div');guide.className='card';guide.id='finishNext';guide.setAttribute('role','status');$('pane-finish').prepend(guide);
 const style=document.createElement('style');style.textContent='.next-action{outline:3px solid #ff9b20;outline-offset:5px;box-shadow:0 0 20px #ff9b2044}.job-under-button{font-size:13px;max-width:300px;white-space:pre-line;color:#d5bddf;margin-top:12px}.finish-buttons{align-items:flex-start}.job-button-wrap{display:inline-flex;flex-direction:column;align-items:flex-start}';document.head.append(style);
 const tracked=['decrypt','encrypt','resign','decryptQuick','encryptedImportGo','sendPs5','getGtaGo','applyProposal'];
 const labels={decrypt:'Decrypt',encrypt:'Encrypt edits',resign:'Resign'};
 for(const id of tracked){const b=$(id);if(!b)continue;const wrap=document.createElement('div');wrap.className='job-button-wrap';b.before(wrap);wrap.append(b);const p=document.createElement('div');p.id=id+'JobStatus';p.className='job-under-button';p.setAttribute('role','status');wrap.append(p);}
 const allocationHint=document.createElement('p');allocationHint.id='cloudAllocationHint';allocationHint.className='muted';allocationHint.textContent='For cloud-download errors, use Decrypt, then Encrypt edits for the selected player to check the save allocation. Resign alone only changes the owner.';$('resign').closest('.finish-buttons').after(allocationHint);
 const origins=new Map();
 document.addEventListener('click',e=>{const id=e.target.closest('button')?.id;if(!tracked.includes(id))return;const s=active();if(s)origins.set(s.id,id);},true);
 function jobText(j){if(j.operation==='cloudrepair')return window.twistJobText(j);const name=labels[j.operation]||j.operation;const parts=j.parts?' · '+j.partsDone+' of '+j.parts+' files ready':'';if(j.ready)return name+' complete.';if(j.error)return name+': '+j.error+(j.status==='submission-uncertain'?' Do not submit again; check this job or export troubleshooting logs.':'');return name+': '+({queued:'Waiting for GarlicSaves',processing:'GarlicSaves is processing your save',submitting:'Sending to GarlicSaves',done:'Preparing the finished package'}[j.status]||j.status)+parts+'.';}
 function update(){
  const s=active();allocationHint.hidden=!s||s.format!=='encrypted';for(const b of document.querySelectorAll('.next-action'))b.classList.remove('next-action');
  for(const id of tracked)if($(id+'JobStatus'))$(id+'JobStatus').textContent='';
  if(!s){guide.textContent='Open your save first.';return;}
  for(const op of ['decrypt','encrypt','resign']){const j=s.jobs.findLast(j=>j.operation===op);if(j)$(op+'JobStatus').textContent=jobText(j);}
  const latest=s.jobs.at(-1),origin=origins.get(s.id);if(latest&&origin&&$(origin+'JobStatus'))$(origin+'JobStatus').textContent=jobText(latest);
  const running=s.jobs.find(j=>!['done','failed','rejected','abandoned'].includes(j.status));let next;
  if(running)guide.textContent='Please wait — '+jobText(running);
  else if(s.format==='decoded'){guide.textContent='Next: 1. Check the player below. 2. Click Encrypt edits. When it finishes, Save a copy is optional, then Send to PS5.';next='encrypt';$('exportNote').textContent='Encrypt edits first. Then optionally save a copy and send it to PS5.';$('sendPs5').disabled=true;}
  else if(s.signedAccount&&targetAccount()&&s.signedAccount.toLowerCase()!==targetAccount().toLowerCase()){guide.textContent='Next: Resign this encrypted save to the selected player. Then Save a copy (optional) → Send to PS5.';next='resign';$('sendPs5').disabled=true;}
  else{guide.textContent='Encrypted package ready. Encrypt edits uses the destination selected at that time. You can run a separate Resign job below, or continue to Send to PS5.';next='sendPs5';$('exportNote').textContent='Save a copy is optional. Review the player before sending to PS5.';}
  if(!running&&s.format==='encrypted'&&!s.jobs.some(j=>j.operation==='resign')&&s.signedAccount===targetAccount().toLowerCase())$('resignJobStatus').textContent='Encrypt edits used this destination. A separate Resign job is available if you need it.';
  if(next&&!$(next).disabled)$(next).classList.add('next-action');
 }
 const originalCrypto=cryptoAction;cryptoAction=async function(operation){const id=activeId;const p=$(operation+'JobStatus');if(p)p.textContent='Sending request to GarlicSaves…';try{return await originalCrypto(operation);}finally{try{const rows=await api('list');for(const row of rows)sessions.set(row.id,row);if(activeId===id)render();}catch{}}};
 const previous=buttonState;buttonState=function(){previous();update();};
 window.addEventListener('twist-console-state',e=>{const s=e.detail;if(!s)return;const id=s.direction==='download'?'getGtaGo':'sendPs5';if($(id+'JobStatus'))$(id+'JobStatus').textContent=s.status==='idle'?'':s.message;});
 window.addEventListener('twist-account-changed',()=>buttonState());render();
})();
