(()=>{
 const settings=document.getElementById('settings');if(!settings)return;
 const section=document.createElement('section'),heading=document.createElement('h3'),check=document.createElement('button'),state=document.createElement('p');
 heading.textContent='App updates';check.id='checkForUpdates';check.textContent='Check for updates';check.className='secondary';state.id='updateCheckStatus';state.className='muted';state.setAttribute('role','status');
 section.append(heading,check,state);settings.querySelector('.dialog-heading').after(section);
 const prompt=document.createElement('dialog');prompt.id='releaseUpdate';prompt.style.maxWidth='640px';
 const title=document.createElement('h2'),notes=document.createElement('pre'),hint=document.createElement('p'),download=document.createElement('button'),later=document.createElement('button');
 notes.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:35vh;overflow:auto;font:inherit';
 hint.textContent='Download the installer, finish any active jobs, then close Twist It and run it to update. Your saves stay where they are.';
 download.id='downloadReleaseUpdate';download.textContent='Download update';later.textContent='Later';later.className='secondary';later.onclick=()=>prompt.close();
 prompt.append(title,notes,hint,download,later);document.body.append(prompt);
 const full=document.createElement('button');full.id='downloadFullInstaller';full.textContent='Full installer instead';full.className='secondary';full.onclick=async()=>{full.disabled=true;try{hint.textContent='Getting the full installer. This can take a minute.';const r=await window.gta.run('downloadReleaseUpdate');if(!r.ok)throw Error(r.error);hint.textContent=state.textContent=installerMessage(r.data);}catch(e){hint.textContent=e.message;}finally{full.disabled=false;}};
 // What happened after the installer button: started by the app (Windows) or opened in the browser.
 function installerMessage(d){return d&&d.installerStarted?'The installer is opening. Twist It will close now; follow the installer, then Twist It starts again.':'Download opened in your browser. When it finishes, close Twist It and run the downloaded file.';}prompt.append(full);
 let small=false;
 download.onclick=async()=>{download.disabled=true;later.disabled=true;try{hint.textContent=small?'Downloading and checking the update. Twist It will restart when ready.':'Getting the full installer. This can take a minute.';const r=await window.gta.run(small?'installSmallUpdate':'downloadReleaseUpdate');if(!r.ok)throw Error(r.error);state.textContent=small?'Restarting to install the update…':installerMessage(r.data);prompt.close();}catch(e){hint.textContent=e.message+' You can use the full installer instead.';state.textContent=e.message;}finally{download.disabled=false;later.disabled=false;}};
 let checking=false;
 async function run(manual){
  if(checking)return;checking=true;check.disabled=true;if(manual)state.textContent='Checking GitHub…';
  try{const r=await window.gta.run('checkReleaseUpdate');if(!r.ok)throw Error(r.error);const update=r.data;
   if(update.available){small=!!update.smallUpdate;full.style.display=small&&update.downloadUrl?'':'none';download.textContent=small?'Install update & restart':'Download full installer';hint.textContent=small?`Small update: ${Math.ceil(update.smallUpdate.bytes/1048576)} MB. Finish your current work first. Your saves stay where they are.`:'Download the installer, finish active jobs, then close Twist It and run it to update.';title.textContent=`Twist It ${update.version} is available`;notes.textContent=update.notes||'A new Windows release is available.';state.textContent=`Installed: ${update.current}. Available: ${update.version}.`;if(manual||!document.querySelector('dialog[open]'))prompt.showModal();else {const deferred=setInterval(()=>{if(!document.querySelector('dialog[open]')){clearInterval(deferred);prompt.showModal();}},2000);}}
   else if(manual)state.textContent=`You have the latest published Windows release (${update.current}).`;
  }catch{if(manual)state.textContent='Could not check for updates. Check your connection and try again.';}finally{checking=false;check.disabled=false;}
 }
 check.onclick=()=>run(true);
 // Report how the last small update ended (the restart script used to fail silently).
 const result=document.createElement('dialog');result.id='updateResult';result.style.maxWidth='560px';const resultText=document.createElement('p'),resultOk=document.createElement('button');resultOk.textContent='OK';resultOk.onclick=()=>result.close();result.append(resultText,resultOk);document.body.append(result);
 (async()=>{try{const r=await window.gta.run('lastUpdateResult');const u=r&&r.ok&&r.data;if(!u||!u.kind)return;
  resultText.textContent=u.kind==='updated'?`Twist It was updated to ${u.to||u.current}.`:u.kind==='broken'?`The update to ${u.to} stopped partway${u.detail?' ('+u.detail+')':''}. Please download and run the full installer from Settings > Check for updates.`:`The update to ${u.to} did not install${u.detail?' ('+u.detail+')':''}. You are still on ${u.current}. Try again, or use the full installer from Settings > Check for updates.`;
  state.textContent=resultText.textContent;const show=()=>{if(!document.querySelector('dialog[open]'))result.showModal();else setTimeout(show,2000);};show();}catch{}})();
 if(!window.gta.testMode)setTimeout(()=>run(false),12000);
})();
