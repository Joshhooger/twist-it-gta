(()=>{
 const hint=$('cloudAllocationHint');if(!hint)return;
 const button=document.createElement('button');button.id='fixCloudSave';button.textContent='Fix cloud download';hint.before(button);
 hint.textContent='Choose the receiving player above, then click Fix cloud download. Twist It opens, checks and encrypts the save automatically through GarlicSaves. Your original is kept.';
 const note=document.createElement('p');note.id='cloudRepairStatus';note.className='muted';note.setAttribute('role','status');hint.after(note);
 function state(){
  const s=active(),running=s?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));
  button.disabled=busy||!s||!!running||!targetAccount();hint.hidden=!s;
  const job=s?.jobs.findLast(j=>j.operation==='cloudrepair');
  note.textContent=job?job.error||job.pollError||(job.ready?'Checked and encrypted. Save a copy or Send to PS5.':job.phase==='decrypting'?'Opening your save. Please wait…':'Checking and encrypting for the selected player. Please wait…'):'';
  const repairing=!!job&&!['done','failed','rejected','abandoned'].includes(job.status);
  $('account').disabled=repairing;$('customAccount').disabled=repairing;
 }
 button.onclick=()=>act(()=>api('repairCloud',{id:activeId,account:targetAccount(),revision:active()?.revision}),'Cloud repair started. Progress updates here automatically.');
 const importButton=document.createElement('button');importButton.id='encryptedImportRepair';importButton.className='secondary';importButton.textContent='Fix cloud download instead';$('encryptedImportLater').before(importButton);
 importButton.onclick=()=>{const dialog=$('encryptedImportDialog'),id=dialog.dataset.session;dialog.close();if(id!==activeId)return;showTab('finish');window.dispatchEvent(new CustomEvent('twist-cloud-repair-selected'));$('account').focus();status('Check the receiving player, then click Fix cloud download.');};
 const previousButtons=buttonState;buttonState=function(){previousButtons();state();};
 const previousRender=render;render=function(){previousRender();state();};
 window.addEventListener('twist-account-changed',state);state();
})();
