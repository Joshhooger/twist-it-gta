'use strict';
(()=>{
 const $=id=>document.getElementById(id),dialog=$('getGtaDialog');let enabled=false,authPending=false,setupStep='',polling=false,authNote='';
 const call=async(op,q={})=>{const r=await window.gta.run(op,q);if(!r.ok)throw Error(r.error);return r.data;};
 const panel=document.createElement('section');panel.id='builtInGarlicSetup';panel.hidden=true;
 panel.innerHTML='<div class="row"><button id="builtInSignIn">Sign in with GarlicSaves</button><button id="builtInImport" class="secondary">Use existing Garlic sign-in</button><button id="builtInCancelLogin" class="secondary" hidden>Cancel sign-in</button></div><p id="builtInLoginState" role="status"></p><label id="builtInApproval" hidden>Approve this code in your browser<input id="builtInUserCode" readonly><input id="builtInSignInLink" readonly aria-label="Sign-in link"></label>';
 $('garlicSetupFirst').append(panel);
 const steps=document.createElement('div');steps.id='builtInConsoleSteps';steps.className='row';steps.hidden=true;
 steps.innerHTML='<button id="builtInPair" class="secondary">Pair selected PS5</button><button id="builtInPlayers" class="secondary">Load PS5 players</button>';
 $('getGtaConsole').closest('label').after(steps);
 const note=text=>$('getGtaStatus').textContent=text;
 async function refresh(){
  const state=await call('refreshGarlicSetup');if(!state.bundled)return;enabled=true;panel.hidden=false;steps.hidden=false;
  $('garlicSetupFirst').querySelector('h3').textContent='1. Sign in — transfer is built in';
  $('garlicSetupFirst').querySelector('p').textContent='Sign in through GarlicSaves in your browser. Twist It saves your key automatically. Then find your PS5, pair it and load its players below.';
  for(const id of ['getGarlicWebsite','openGarlicSetup','chooseGarlicFolder','confirmGarlicSetup'])$(id).hidden=true;
  for(const p of dialog.querySelectorAll('p'))if(p.textContent.startsWith('Uses your own GarlicTransfer'))p.textContent='Uses your GarlicSaves sign-in and the built-in transfer backend. Downloading sends the selected save to GarlicSaves for decryption. The PS5 may restart after the download.';
  for(const p of $('settings').querySelectorAll('p'))if(p.textContent.startsWith('Normal setup uses'))p.textContent='Sign in with GarlicSaves to save your key automatically, or import your existing Garlic sign-in. The manual key field below is optional.';
  dialog.dataset.setupConfirmed='true';
  $('builtInSignIn').disabled=authPending||state.busy||!!setupStep;
  $('builtInImport').disabled=authPending||state.busy||!!setupStep;
  $('getGtaFind').disabled=dialog.dataset.discoveryBusy==='true'||!state.canDiscover||authPending||!!setupStep;
  const chosen=!!$('getGtaConsole').value;
  $('builtInPair').disabled=!chosen||!state.canDiscover||authPending||!!setupStep||($('setupPairingStatus')?.dataset.paired==='true'&&$('setupPairingStatus')?.dataset.hostId===$('getGtaConsole').value);
  $('builtInPlayers').disabled=!chosen||!state.canDiscover||authPending||!!setupStep;
  $('builtInCancelLogin').hidden=!authPending;
  if(!authPending)$('builtInLoginState').textContent=authNote||(state.hasKey?'Signed in. Your key is loaded.':'Not signed in yet.');
  $('garlicUseSaved').textContent='Use existing Garlic sign-in';
  $('keyState').textContent='GarlicSaves: '+(state.hasKey?'signed in':'sign in above')+' · Gemini: '+(state.gemini?'key loaded':'optional');
 }
 $('builtInSignIn').onclick=async()=>{try{authPending=true;authNote='Opening GarlicSaves sign-in…';await refresh();await call('garlicSignIn');$('builtInLoginState').textContent='Opening sign-in in your browser…';}catch(e){authPending=false;authNote=e.message;await refresh();}};
 $('builtInCancelLogin').onclick=async()=>{await call('garlicCancelSignIn');authPending=false;authNote='Sign-in cancelled.';$('builtInApproval').hidden=true;await refresh();};
 async function importSetup(){try{await call('garlicImportSetup');await refresh();note('Saved Garlic sign-in and pairings imported. Find your PS5 next.');}catch(e){note(e.message);}}
 $('builtInImport').onclick=importSetup;
 const saved=$('garlicUseSaved').onclick;$('garlicUseSaved').onclick=()=>enabled?importSetup():saved();
 async function setup(kind){try{const hostId=$('getGtaConsole').value;if(!hostId)throw Error('Choose your PS5 first.');setupStep=kind;dialog.dataset.consoleOperationRequested='true';await refresh();const s=await call('garlicSetupConsole',{hostId,kind});note(s.message);if(s.status==='done'){setupStep='';await refresh();}}catch(e){setupStep='';note(e.message);await refresh();}}
 $('builtInPair').onclick=()=>setup('pair');$('builtInPlayers').onclick=()=>setup('players');
 $('getGtaConsole').addEventListener('change',()=>refresh().catch(()=>{}));
 const open=$('getGta').onclick;$('getGta').onclick=async()=>{await open();await refresh();};
 const settings=$('settingsOpen').onclick;$('settingsOpen').onclick=()=>{settings();if(enabled){const button=$('garlicUseSaved');button.textContent='Use existing Garlic sign-in';}refresh().catch(()=>{});};
 // Settings also provides an explicit route into the same built-in sign-in flow.
 const settingsSignIn=document.createElement('button');settingsSignIn.id='settingsGarlicSignIn';settingsSignIn.className='secondary';settingsSignIn.textContent='Sign in with GarlicSaves';$('garlicUseSaved').after(settingsSignIn);
 settingsSignIn.onclick=async()=>{$('settings').close();await $('getGta').onclick();};
 setInterval(async()=>{if(!enabled||polling||(!dialog.open&&!authPending&&!setupStep))return;polling=true;try{
  if(authPending){const a=await call('garlicSignInStatus');authNote=a.message||'';$('builtInLoginState').textContent=authNote;if(a.status==='pending'){$('builtInApproval').hidden=false;$('builtInUserCode').value=a.userCode||'';$('builtInSignInLink').value=a.verificationUri||'';}if(!['pending','starting'].includes(a.status)){authPending=false;$('builtInApproval').hidden=true;}}
  if(setupStep){const s=await call('consoleStatus');note(s.prompt?.message||s.message);if(['done','failed','cancelled'].includes(s.status)){const was=setupStep;setupStep='';dialog.dataset.consoleOperationRequested='false';if(s.status==='done'&&was==='players')await $('refreshGtaPlayers').onclick();}}
  await refresh();
 }catch(e){note(e.message);}finally{polling=false;}},1000);
 refresh().catch(()=>{});
})();
