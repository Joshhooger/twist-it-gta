(()=>{
 const manual=document.createElement('button');manual.id='manualPlayerAccount';manual.className='secondary';manual.textContent='Enter PSN account ID manually';
 const input=document.getElementById('customAccount'),details=input.closest('details');details.before(manual);
 const help=document.createElement('p');help.className='muted';help.textContent='Enter the receiving player’s 16-character hexadecimal PSN account ID. This is different from their online name, local console user ID or GarlicSaves API key.';details.append(help);
 manual.onclick=()=>{details.open=true;document.getElementById('account').value='';document.getElementById('account').dispatchEvent(new Event('change'));input.focus();};
 const validity=document.createElement('p');validity.className='muted';validity.setAttribute('role','status');details.append(validity);
 const previous=buttonState;buttonState=function(){previous();const value=input.value.trim(),valid=!value||/^(?!0{16}$)[0-9a-f]{16}$/i.test(value);validity.textContent=valid?'':'Use exactly 16 characters: 0–9 and A–F.';if(!valid)for(const id of ['encrypt','resign','fixCloudSave','sendPs5']){const b=document.getElementById(id);if(b)b.disabled=true;}};
 input.addEventListener('input',()=>buttonState());
 const dialog=document.getElementById('getGtaDialog'),fallback=document.createElement('section');fallback.className='card';fallback.id='manualPlayerFallback';
 const title=document.createElement('h3');title.textContent='Player still missing?';const text=document.createElement('p');text.textContent='Download your save as a ZIP in GarlicTransfer, then open it here. You can enter the receiving PSN account ID manually when signing. A PSN account ID alone cannot choose a local console user for downloading.';
 const open=document.createElement('button');open.id='openManualPlayerZip';open.className='secondary';open.textContent='Open downloaded ZIP';open.onclick=async()=>{dialog.close();const previousId=activeId;await document.getElementById('open').onclick();if(active()&&activeId!==previousId){showTab('finish');manual.onclick();}};
 fallback.append(title,text,open);dialog.append(fallback);
})();
