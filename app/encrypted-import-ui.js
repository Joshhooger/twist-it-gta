// Offer decryption when a package becomes active, including newly imported files.
(()=>{
 const offered=new Set();let scheduled=false;
 const dialog=document.createElement('dialog');dialog.id='encryptedImportDialog';
 dialog.innerHTML='<h2>This save needs decrypting first.</h2><p id="encryptedImportName"></p><p>Decrypting sends this package to GarlicSaves using your own saved key. Your original stays untouched.</p><button id="encryptedImportGo">Decrypt and open for editing</button> <button id="encryptedImportLater" class="quiet">Not now</button>';
 document.body.append(dialog);
 const original=render;
 render=function(){original();if(scheduled)return;scheduled=true;setTimeout(()=>{scheduled=false;const s=active();if(s?.finishedOutput&&s.format==='encrypted'){offered.add(s.id);if(dialog.open)dialog.close();showTab('finish');return;}if(!s||busy||s.format!=='encrypted'||offered.has(s.id)||s.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status))||document.querySelector('dialog[open]'))return;offered.add(s.id);dialog.dataset.session=s.id;document.getElementById('encryptedImportName').textContent=s.name;dialog.showModal();},0);};
 document.getElementById('encryptedImportLater').onclick=()=>dialog.close();
 document.getElementById('encryptedImportGo').onclick=()=>{const id=dialog.dataset.session;dialog.close();if(activeId!==id||active()?.format!=='encrypted')return;cryptoAction('decrypt');};
 render();
})();
