(()=>{
 const $=id=>document.getElementById(id),dialog=$('getGtaDialog');let seen=null,pendingReturn=null,checking=false;
 const call=async(op,q={})=>{const r=await window.gta.run(op,q);if(!r.ok)throw Error(r.error);return r.data;};
 const note=t=>$('getGtaStatus').textContent=t;
 function fill(id,rows,label){$(id).replaceChildren(new Option(label,''));for(const r of rows)$(id).add(new Option(r.name,r.id));$(id).value='';}
 $('getGta').onclick=async()=>{dialog.dataset.consoleOperationRequested='false';dialog.showModal();try{const setup=await call('consoleSetup');note(setup.message||'Choose your PS5 and player. I handle the files and decryption.');}catch(e){note(e.message);}};
 $('getGtaClose').onclick=()=>dialog.close();
 const ipLabel=document.createElement('label');ipLabel.textContent='PS5 IP address (optional — use if Find cannot see your PS5)';
 const ip=document.createElement('input');ip.id='getGtaIp';ip.placeholder='Example: 192.168.1.20';ip.autocomplete='off';ip.spellcheck=false;ipLabel.append(ip);$('getGtaFind').before(ipLabel);
 try{ip.value=localStorage.getItem('twist-ps5-discovery-ip')||'';}catch{}
 $('getGtaFind').after($('getGtaStatus'));
 let finding=false;
 $('getGtaFind').onclick=async()=>{if(finding)return;finding=true;dialog.dataset.discoveryBusy='true';const button=$('getGtaFind');button.disabled=true;const address=ip.value.trim();try{note(address?'Checking the PS5 at '+address+'…':'Looking for your PS5…');const rows=await call('consoleDiscover',{address});playerRequest++;fill('getGtaConsole',rows.map(c=>({id:c.hostId,name:c.name+' · '+c.host})),'Choose your PS5');fill('getGtaUser',[],'Choose console first');note(rows.length?'PS5 found. Choose it below, then pair it.':address?'No PS5 responded at that IP address. Check the address and make sure the PS5 is on.':'No PS5 found automatically. Enter its IP address above and try again.');if(rows.length)try{localStorage.setItem('twist-ps5-discovery-ip',address);}catch{}}catch(e){note(e.message);}finally{finding=false;delete dialog.dataset.discoveryBusy;button.disabled=false;}};

 let playerRequest=0;
 const refreshPlayers=document.createElement('button');refreshPlayers.id='refreshGtaPlayers';refreshPlayers.className='secondary';refreshPlayers.textContent='Refresh players';$('getGtaUser').closest('label').after(refreshPlayers);
 async function loadPlayers(){const request=++playerRequest,hostId=$('getGtaConsole').value;fill('getGtaUser',[],'Choose the player');$('getGtaGo').disabled=true;if(!hostId)return;refreshPlayers.disabled=true;note('Reading saved players from GarlicTransfer…');try{const r=await call('consoleUsers',{hostId});if(request!==playerRequest||hostId!==$('getGtaConsole').value)return;fill('getGtaUser',r.users,r.setupRequired?'Load players first':'Choose the player');dialog.dataset.pairingRequired=r.setupRequired?'true':'false';note(r.message||'Players loaded. Choose the player, then get your save.');}catch(e){if(request!==playerRequest||hostId!==$('getGtaConsole').value)return;dialog.dataset.pairingRequired=/pair|browse.*console/i.test(e.message)?'true':'false';note(e.message);}finally{if(request===playerRequest)refreshPlayers.disabled=false;}}
 $('getGtaConsole').onchange=loadPlayers;refreshPlayers.onclick=loadPlayers;
 $('getGtaGo').onclick=async()=>{if(!$('getGtaConsole').value||!$('getGtaUser').value){note('Pick the console AND the player, champ. I am not guessing.');return;}try{$('getGtaGo').disabled=true;dialog.dataset.consoleOperationRequested='true';const s=await call('consoleDownload',{hostId:$('getGtaConsole').value,userId:$('getGtaUser').value,acknowledged:true});note(s.message);}catch(e){note(e.message);}finally{$('getGtaGo').disabled=false;}};
 $('getGtaStop').onclick=async()=>{try{note((await call('consoleCancel')).message);}catch(e){note(e.message);}};
 const oldSend=$('sendPs5').onclick;
 $('sendPs5').onclick=async()=>{
  if(!active()?.consoleSource||(targetAccount()&&targetAccount().toLowerCase()!==active().consoleSource.account))return oldSend();
  try{showTab('finish');$('consoleTransfer').dataset.preparing='true';$('consoleTransfer').hidden=false;$('consoleStatus').textContent='Handling encryption and preparing the return to the original console user…';
   const r=await call('consoleReturn',{id:activeId});if(r.session)setSession(r.session);
   if(r.pending){pendingReturn=activeId;status('Encrypting for the original player. I will show the final destination when it is ready.');}
   else window.dispatchEvent(new CustomEvent('twist-console-plan',{detail:r.plan}));
  }catch(e){$('consoleStatus').textContent=e.message;status(e.message,true);}finally{$('consoleTransfer').dataset.preparing='false';}
 };
 const oldState=buttonState;buttonState=function(){oldState();const s=active();if(s?.consoleSource&&!busy&&!s.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status))){$('sendPs5').disabled=false;$('sendPs5').textContent='Send back to PS5';}else $('sendPs5').textContent='Send to PS5';};
 setInterval(async()=>{
  if(checking)return;checking=true;
  try{
   const s=await call('consoleStatus');window.dispatchEvent(new CustomEvent('twist-console-state',{detail:s}));const prompt=document.getElementById('downloadPrompt');prompt.hidden=s.prompt?.kind!=='download-power'||!['starting','running'].includes(s.status);if(!prompt.hidden)document.getElementById('downloadPromptText').textContent=s.prompt.message;
   if(dialog.open&&s.direction==='download'&&(['starting','running'].includes(s.status)||dialog.dataset.consoleOperationRequested==='true')&&['starting','running','done','failed','cancelled'].includes(s.status))note(s.message);
   if(s.direction==='download'&&s.importedId){const rows=await call('list');for(const row of rows){sessions.set(row.id,row);if(row.id===activeId)setSession(row);}const imported=sessions.get(s.importedId),j=imported?.jobs.at(-1);const p=$('downloadProgress');if(p){p.hidden=false;p.textContent=j?'Download complete. '+window.twistJobText(j):s.message;}if(s.importedId!==seen&&s.status==='done'&&j?.id){seen=s.importedId;choose(seen);showTab('finish');dialog.close();status('Download complete. Unlocking your save — '+window.twistJobText(j));}}else if($('downloadProgress')){const show=['download','setup'].includes(s.direction)&&(['starting','running'].includes(s.status)||dialog.dataset.consoleOperationRequested==='true');$('downloadProgress').hidden=!show;if(show)$('downloadProgress').textContent=s.message;}
   if(pendingReturn){const row=sessions.get(pendingReturn),last=row?.jobs.at(-1);if(last?.error||['failed','rejected','submission-uncertain'].includes(last?.status)){pendingReturn=null;status('Encryption needs attention. Check Finish; I will not submit it twice.',true);}else if(row?.format==='encrypted'&&!row.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status))){const id=pendingReturn;pendingReturn=null;const r=await call('consoleReturn',{id});if(r.plan){window.dispatchEvent(new CustomEvent('twist-console-plan',{detail:r.plan}));showTab('finish');}}}
  }catch(e){if(pendingReturn){pendingReturn=null;status(e.message,true);}}
  finally{checking=false;}
 },1200);
 document.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b?.disabled)return;
  if(['encrypt','resign','sendPs5','applyMoney','addCars','addGuns'].includes(b.id)){
   const s=active();if(!s)status('A save first, genius. Click Get GTA VI save or drop one in.',true);
   else if(s.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status)))status('Slow your ass down. The current job is still working—let it finish.',true);
   else if(s.format==='encrypted'&&['applyMoney','addCars','addGuns'].includes(b.id))status('That save is still locked, champ. Decrypt it first, then edit it.',true);
  }
 },true);
})();
document.getElementById('openGarlicSetup').onclick=async()=>{try{const r=await window.gta.run('openGarlicSetup');if(!r.ok)throw Error(r.error);document.getElementById('getGtaStatus').textContent='Twist It is watching for your saved setup. If needed, sign in and pair your PS5 in GarlicTransfer, then open its save list. When the setup message above says the information was found, close GarlicTransfer and return here.';}catch(e){document.getElementById('getGtaStatus').textContent=e.message;}};

document.getElementById('getGarlicWebsite').onclick=()=>window.gta.run('openGarlicWebsite');
