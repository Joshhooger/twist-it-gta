'use strict';
(()=>{
 const $=id=>document.getElementById(id),storage='twistit.gta.walkthrough.v1';
 let prefs;try{prefs=JSON.parse(localStorage.getItem(storage))||{};}catch{prefs={};}prefs.tabs=prefs.tabs||{};
 let enabled=!prefs.dismissed,phase=prefs.coreDone?'edit':'get',fileAcknowledged=null,slotAcknowledged=null,step=0,lastTab=null,anchor=null,signature='',transfer={status:'idle'},openedFinish=false,observedId=null,observedRevision=null,ignoredFailure=null;
 const ownershipAcknowledged=new Set();
 const card=document.createElement('section');card.id='walkthrough';card.className='walkthrough-card';card.setAttribute('aria-label','Walkthrough');card.innerHTML='<small id="coachKind">WALKTHROUGH</small><h3 id="coachTitle"></h3><p id="coachText" aria-live="polite"></p><div class="walkthrough-actions"><button id="coachNext">Next</button><button id="coachFinish" class="secondary">Done editing → Finish</button></div><button id="coachSkip" class="coach-dismiss">Skip walkthrough</button>';
 document.body.append(card);
 const save=()=>localStorage.setItem(storage,JSON.stringify(prefs));
 function clear(){anchor?.classList.remove('walkthrough-target');anchor=null;}
 function position(){if(card.classList.contains('process-wait'))return;if(!anchor||card.parentElement.tagName==='DIALOG')return;const r=anchor.getBoundingClientRect(),w=card.offsetWidth,h=card.offsetHeight;let left=r.right+18;if(left+w>innerWidth-14)left=Math.max(14,r.left-w-18);let top=Math.max(14,Math.min(r.top,innerHeight-h-14));if(r.width>innerWidth*.65){left=innerWidth-w-18;top=Math.min(innerHeight-h-18,r.bottom+16);if(top<14)top=14;}card.style.left=left+'px';card.style.top=top+'px';}
 function show(id,title,text,{next,finish=false,label='Next',wait=false,kind='WALKTHROUGH'}={}){
  const target=typeof id==='string'?document.querySelector(id):id;if(!target||!target.getClientRects().length){card.hidden=true;clear();return;}
  const dialog=target.closest('dialog[open]');const parent=dialog||document.body;if(card.parentElement!==parent){if(dialog&&dialog.querySelector('.dialog-heading'))dialog.querySelector('.dialog-heading').after(card);else parent.append(card);}
  const centered=kind.startsWith('WAIT');card.classList.toggle('process-wait',centered);
  const key=[id,title,text,label,wait,kind].join('|');if(key!==signature||anchor!==target){clear();anchor=target;target.classList.add('walkthrough-target');signature=key;if(!centered)target.scrollIntoView({block:'nearest',behavior:'smooth'});}
  card.hidden=false;$('coachSkip').hidden=centered;$('coachKind').textContent=kind;$('coachTitle').textContent=title;$('coachText').textContent=text;
  $('coachNext').textContent=label;$('coachNext').hidden=!next;$('coachNext').disabled=wait;$('coachNext').onclick=next||null;$('coachFinish').hidden=!finish;$('coachFinish').onclick=()=>{phase='finish';showTab('finish');tick();};position();
 }
 function markTab(){prefs.tabs[tab]=true;save();step=0;tick();}
 const tutorials={
  money:[['#moneyButtons','Choose your money','Pick a bank amount, Max Cash, or both. Nothing changes until Apply money.',()=>bankChoice!==undefined||cashChoice!==undefined],['#applyMoney','Apply your choice','Click Apply money for the selected save slot. Or skip this edit.']],
  cars:[['#carSearch','Find your vehicle','Search for a car or aircraft. Use the variant menu for a special version.'],['#carChoices','Choose a vehicle','Tick the vehicle you want. Only complete, enabled vehicle definitions are available.',()=>selectedCars.size>0],['#plate','Optional new plate','Enter a plate for the new vehicle, or leave this blank. This does not edit existing cars.'],['#addCars','Add selected vehicles','Click Add selected vehicles. This edits only the selected save slot.']],
  map:[['#clearFog','Uncover the map','Click Clear fog of war if you want the map uncovered. Otherwise skip this edit.']],
  player:[['#fillVitals','Health and armour','Use Max it all for the described player changes, or skip it.'],['#unlockCheats','Optional cheat unlock','Read the warning and tick its acknowledgement first. This clears prerequisite progress counters; it is not required.']],
  weapons:[['#addGuns','Add missing weapons','Add all guns keeps existing items. This edits only the selected save.'],['#loadAmmo','Ammunition','Show the carried ammunition before changing it. Missing ammunition types are not invented.'],['#loadWeaponMods','Weapon attachments','Show fitted attachments and review the experimental editing guidance.']],
  clothing:[['#loadClothing','Read your outfit slots','Show each character’s 11 outfit slots. Open a decoded donor ZIP to use its outfits as a local library.'],['#clothingReview','Review the outfit replacement','Choose the donor outfit and target slot. Copying replaces that one whole outfit. Missing garments are not automatically granted. Clothing insertion and order repair remain experimental.']],
  progress:[['#loadProgress','View the completion checklist','Show the checklist for this save slot. Supported Set buttons change counters and percentages; individual activities and pickups are not completed. Keep a backup.']],
  slots:[['#slotDonor','Optional donor save','For a slot import, open a second ZIP and choose it here. Your current file stays the base.'],['#donorSlot','Choose the donor mission','Pick the donor slot by mission and time. Other slots stay as they are.'],['#importSlot','Review the slot import','Check which slot will be added or replaced. Do not replace a slot you want to keep.']],
  check:[['#checkText','Describe the problem','Tell Check what is wrong with this save. It reads the file without changing it.'],['#runCheck','Check the save','Click Check this save to get its diagnosis.'],['#supportPanel','Detailed troubleshooting','Open this only when there is a real issue. View logs and export a redacted support ZIP for the tester or EarthOnion.']],
  assistant:[['#question','Tell Assistant what you want','Try “add the Booty Bang SUV” or “max money and clear fog”. It asks when anything is unclear.'],['#ask','Ask Assistant','Ask first, then review the complete plan. Asking does not apply an edit.'],['#proposal','Review before applying','Check the selected file and slot. Use the plan button only when the proposed changes match your request.']],
 };
 function tick(){
  if(!enabled&&!['starting','running'].includes(transfer.status)){card.hidden=true;clear();return;}
  if(!document.body.isConnected)return;
  if($('supportDialog')?.open||$('geminiSetupDialog')?.open){card.hidden=true;clear();return;}
  const s=active(),job=s?.jobs.findLast(j=>!j.ready&&!['done','failed','rejected','abandoned'].includes(j.status));
  if(tab!=='finish'&&openedFinish){phase='edit';openedFinish=false;}
  if(s?.id!==observedId){observedId=s?.id;observedRevision=s?.revision;}
  else if(s&&s.revision!==observedRevision){observedRevision=s.revision;if(phase==='edit'&&tutorials[tab]&&!prefs.tabs[tab]){if(step<tutorials[tab].length-1)step++;else{prefs.tabs[tab]=true;save();}}}
  if(transfer.prompt?.kind==='download-power'&&$('getGtaDialog').open){card.hidden=true;clear();return;}
  if(['starting','running'].includes(transfer.status)){
   if(transfer.direction==='upload'){card.hidden=true;clear();return;}
   const target=$('getGtaDialog').open?'#getGtaStatus':'#consoleStatus';
   show(target,transfer.direction==='upload'?'Sending to PS5':'Getting your save',transfer.message,{kind:'WAIT — DO NOT START ANOTHER JOB'});return;
  }
  if(transfer.status==='failed'&&ignoredFailure!==transfer.message){show($('getGtaDialog').open?'#getGtaStatus':'#consoleStatus','This step stopped',transfer.message+' Open detailed troubleshooting if you need to send a report.',{next:()=>{ignoredFailure=transfer.message;window.twistSupport?.open();},label:'Detailed troubleshooting'});return;}
  if(transfer.status==='done'&&transfer.direction==='upload'){show('#export','Transfer complete — optional backup','GarlicTransfer reports completion. Your encrypted file is already stored in Twist It. Save a copy lets you choose a backup filename and folder. You can skip it. Let the PS5 finish/reboot, then load the save in game to confirm it.',{next:()=>{prefs.coreDone=true;save();enabled=false;card.hidden=true;clear();},label:'Done — no extra backup'});return;}
  if($('settings').open){if($('manualGarlicKey')?.open)show('#garlicKey','Manual key override','Use only your own existing API key. The normal path reuses your saved GarlicTransfer sign-in.');else show('#garlicUseSaved','Use your GarlicTransfer sign-in','Sign in through GarlicTransfer once. We reuse its saved key automatically—no website key generation or copying needed.');return;}
  if($('getGtaDialog').open){
   const text=($('garlicSetupState')?.textContent||'')+' '+$('getGtaStatus').textContent;
   const needsSetup=$('getGtaFind').disabled;
   if($('getGtaDialog').dataset.garlicRunning==='true'){show('#garlicSetupState','Setup found — close GarlicTransfer',$('garlicSetupState').textContent,{kind:'WAIT',wait:true});return;}
   if($('getGtaDialog').dataset.setupConfirmed!=='true'&&$('confirmGarlicSetup')&&!$('confirmGarlicSetup').disabled){show('#openGarlicSetup','GarlicTransfer setup','Need to sign in or pair? Open GarlicTransfer for one-time setup. Already paired? Use detected setup below to continue.',{next:()=>$('confirmGarlicSetup').click(),label:'Already set up — continue'});return;}
   if(needsSetup&&/install GarlicTransfer|update GarlicTransfer/i.test(text)){show('#getGtaStatus','Install GarlicTransfer first','Get GarlicTransfer from its official website, install it, then come back here.',{next:()=>document.getElementById('getGarlicWebsite').click(),label:'Get GarlicTransfer'});return;}
   if(needsSetup||$('getGtaDialog').dataset.pairingRequired==='true'||/Browse this console once|Pair this console|No pairing for/i.test($('getGtaStatus').textContent)){show('#openGarlicSetup','One-time GarlicTransfer setup','Open GarlicTransfer, sign in, pair and browse this PS5 once. Close it completely and come back. Your saved key is detected automatically.',{next:()=>document.getElementById('openGarlicSetup').click(),label:'Open GarlicTransfer'});return;}
   if($('getGtaConsole').options.length<2){show('#getGtaFind','Find your PS5','Turn the PS5 on and use the same network as this PC. Click Find my PS5.');return;}
   if(!$('getGtaConsole').value){show('#getGtaConsole','Choose your console','Pick the PS5 you want to download from.');return;}
   if(!$('getGtaUser').value){show('#getGtaUser','Choose the player','Pick the person whose GTA VI save you want. We capture their account ID automatically.');return;}
   show('#getGtaGo','Get the save','Click this button. We find GTA VI, download its complete save and decrypt it here. Follow the PS5 prompt only if it appears.');return;
  }
  if($('loaded').classList.contains('preparing')){card.hidden=true;clear();return;}
  if(job){show('#fileState',job.operation==='decrypt'?'Unlocking your save':'Preparing your console copy',window.twistJobText(job)+'. Editing and sending stay blocked while this job runs.',{kind:'WAIT',next:job.canStopWaiting?()=>window.twistStopWaiting():null,label:'Stop waiting'});return;}
  if(!s){if(prefs.coreDone){card.hidden=true;clear();return;}show('#getGta','Get your GTA VI save','Start here to download from your PS5. Already have a ZIP? Open ZIPs is also fine.');return;}
  if(s.finishedOutput&&s.format==='encrypted'){cloudRepairRequested=false;fileAcknowledged=s.id;phase='finish';if(tab!=='finish')showTab('finish');}
  if(fileAcknowledged!==s.id&&!prefs.coreDone){show('#fileName','This is your imported file','This is your save. We kept your original safe.',{next:()=>{fileAcknowledged=s.id;phase='slots';tick();}});return;}
  if(s.format==='encrypted'&&phase!=='finish'&&tab!=='finish'){
   show('#decryptQuick','Unlock it before editing','Click Decrypt to edit. A downloaded save normally does this automatically. This uses your own GarlicSaves key.');return;
  }
  if(slotAcknowledged!==s.id&&!prefs.coreDone&&s.summary.saves.length){show('#slot','These are your save slots','Pick the mission and time you want to edit. Each tab edits this slot.',{next:()=>{slotAcknowledged=s.id;phase='edit';tick();}});return;}
  if(tab==='finish'||phase==='finish'){
   phase='finish';openedFinish=true;
   if($('consoleResignRequired')&&!$('consoleResignRequired').hidden){show('#consoleResignTarget','Prepare for the receiving player','The PS5 player differs from the account used for this package. Click the highlighted button to resign for that selected PS5 player. We will return to the transfer review when it finishes.');return;}
   if(!/^(?!0{16}$)[0-9a-f]{16}$/i.test(targetAccount())){const details=$('customAccount').closest('details');if(details.open){show('#customAccount','Add the player’s account ID','Paste the 16-character hexadecimal PSN account ID. This is not a username, password or GarlicSaves API key.');return;}show('#account','Choose the destination player','Choose a saved account. For a different person, open Add another player and paste their 16-character PSN account ID—not an API key.',{next:()=>{details.open=true;$('customAccount').focus();tick();},label:'Add another player'});return;}
   if(cloudRepairRequested&&$('fixCloudSave')){show('#fixCloudSave','Fix cloud download','Click once. Twist It opens, checks and encrypts the save for the player above. Your original is kept.');return;}
   if(s.format!=='encrypted'){show('#encrypt','Encrypt for the selected player',s.consoleSource?.account===targetAccount().toLowerCase()?'Click Encrypt edits. Your downloaded player is already selected. No extra resign step is needed.':'Check the player above, then click Encrypt edits. This also signs the save for that player.');return;}
   if(s.signedAccount&&s.signedAccount!==targetAccount().toLowerCase()){show('#resign','You changed the destination player','This package was prepared for a different account. Click Resign for the newly selected account.');return;}
   const ownershipKey=s.id+':'+s.revision+':'+targetAccount();
   if(!s.signedAccount&&!ownershipAcknowledged.has(ownershipKey)){show('#resign','Check who this encrypted save belongs to','This imported file has no verified account information. If it belongs to someone else, click Resign. If you know it is already signed to this player, continue without another resign.',{next:()=>{ownershipAcknowledged.add(ownershipKey);tick();},label:'Already signed—continue'});return;}
   if($('consoleTransfer').dataset.preparing==='true'){show('#consoleStatus','Preparing your destination','We are checking the original PS5, player and game. These fields will be filled in automatically; wait for the final review.',{kind:'WAIT — DO NOT START ANOTHER JOB'});return;}
   if(!$('consoleTransfer').hidden&&$('consoleReview').textContent){
    if(!$('consoleAgree').checked){show('#consoleAgree','Confirm the player and console','Read the destination above. Confirm only if it is the right console and player and you have a backup.');return;}
    show('#consoleStart','Start sending to PS5','Before upload, GarlicTransfer requires the selected original saves to be removed on the destination PS5. Back up first and remove only this game’s selected saves. Then click Start transfer and follow the console instructions.',{kind:'FINAL CONSOLE REVIEW'});return;
   }
   if(!$('consoleTransfer').hidden){
    if($('consoleChoice').options.length<2){show('#consoleFind','Find the destination PS5','Click Find my PS5, then choose the console.');return;}
    if(!$('consoleChoice').value){show('#consoleChoice','Choose the destination console','Pick the PS5 that should receive this save.');return;}
    if(!$('consoleUser').value){show('#consoleUser','Choose the receiving player','Choose the console user matching the account you encrypted or resigned for.');return;}
    if(!$('consoleTitle').value){show('#consoleTitle','Match the game','Use the title ID from the original save folder. Downloaded saves remember this automatically.');return;}
    show('#consolePrepare','Review the destination','Click Review transfer. Nothing is sent until you confirm and Start.');return;
   }
   show('#sendPs5','Send it back','Click Send back to PS5. Next we will confirm the destination, follow the PS5 instructions and stay with you until transfer completion. A separate backup can be saved afterwards.',{next:()=>$('sendPs5').click(),label:'Continue to transfer'});return;
  }
  if(lastTab!==tab){lastTab=tab;step=0;}
  const list=tutorials[tab];
  if(list&&!prefs.tabs[tab]){
   let item=list[Math.min(step,list.length-1)];if(item[3]?.()&&step<list.length-1)item=list[++step];
   if(!document.querySelector(item[0])?.getClientRects().length){show('[data-tab="'+tab+'"]','Edit this tab','Choose the options you want on this tab. You can skip any optional edit.',{finish:true,next:markTab,label:'Got it'});return;}
   const requiresChoice=!!item[3]&&!item[3]();
   show(item[0],item[1],item[2],{finish:true,next:()=>{if(requiresChoice){markTab();return;}if(step<list.length-1){step++;tick();}else markTab();},label:requiresChoice?'Skip this edit':step<list.length-1?'Next tip':'Done with this tab',kind:'FIRST TIME ON '+tab.toUpperCase()});return;
  }
  if(prefs.coreDone){card.hidden=true;clear();return;}
  show('#saveTop','Keep editing, or finish','Choose another tab to make more changes. When you are done, click Finish.',{finish:true});
 }
 $('coachSkip').onclick=()=>{prefs.dismissed=true;save();enabled=false;card.hidden=true;clear();};
 $('walkthroughStart').onclick=()=>{prefs={tabs:{}};save();enabled=true;phase='get';fileAcknowledged=null;slotAcknowledged=null;step=0;signature='';tick();};
 $('sendPs5').addEventListener('click',()=>{enabled=true;prefs.dismissed=false;prefs.coreDone=false;phase='finish';save();setTimeout(tick,0);});
 window.addEventListener('twist-console-state',e=>{transfer=e.detail;tick();});
 window.addEventListener('twist-upload-completed',()=>{prefs.coreDone=true;save();enabled=false;card.hidden=true;clear();});
 window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
 let cloudRepairRequested=false;
 window.addEventListener('twist-cloud-repair-selected',()=>{cloudRepairRequested=true;fileAcknowledged=activeId;phase='finish';tick();});
 let started=false;
 const interval=setInterval(async()=>{if(!started){try{const r=await window.gta.run('startupStatus');if(!r.data?.finished)return;started=true;}catch{return;}}tick();},600);
 window.twistWalkthrough={status:()=>({enabled,phase,tab,step,highlight:anchor?.id||anchor?.getAttribute('data-tab')||null}),refresh:tick};
})();


