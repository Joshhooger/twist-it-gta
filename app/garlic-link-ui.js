// Re-read the user's own saved setup on return/focus. No login/token request here.
(()=>{
 const $=id=>document.getElementById(id);let refreshing=false,last=null;
 async function refresh(force=false){
  if(refreshing)return;refreshing=true;
  try{const r=await window.gta.run('refreshGarlicSetup',{force});if(!r.ok)throw Error(r.error);last=r.data;
   $('getGtaDialog').dataset.garlicRunning=last.garlicProcess?.running?'true':'false';
   $('getGtaDialog').dataset.setupReady=last.setupReady?'true':'false';
   if(last.setupReady&&!last.garlicProcess?.running&&$('getGtaDialog').dataset.pairingRequired==='true'&&!$('getGtaUser').value)$('getGtaDialog').dataset.pairingRequired='false';
   $('garlicSetupState').textContent=last.message;$('garlicLinkState').textContent=last.message;
   const working=last.busy||['starting','running'].includes(last.status?.status);
   if($('confirmGarlicSetup'))$('confirmGarlicSetup').disabled=!last.canDiscover||working;
   $('getGtaFind').disabled=!last.canDiscover||working||$('getGtaDialog').dataset.setupConfirmed!=='true';
   $('getGtaGo').disabled=!last.canDiscover||working||$('getGtaDialog').dataset.pairingRequired==='true'||!$('getGtaConsole').value||!$('getGtaUser').value;
   $('keyState').textContent='GarlicSaves: '+(last.hasKey?'key loaded':'finish GarlicTransfer sign-in')+' · Gemini: '+(last.gemini?'key loaded':'optional');
   return last;
  }catch(e){$('garlicSetupState').textContent=e.message;$('garlicLinkState').textContent=e.message;}
  finally{refreshing=false;}
 }
 $('garlicCheckSetup').onclick=()=>refresh();
 if($('chooseGarlicFolder'))$('chooseGarlicFolder').onclick=async()=>{try{const r=await window.gta.run('chooseGarlicFolder');if(!r.ok)throw Error(r.error);if(r.data&&r.data.chosen)await refresh(true);}catch(e){$('garlicSetupState').textContent=e.message;$('garlicLinkState').textContent=e.message;}};$('garlicUseSaved').onclick=()=>refresh(true);
 const oldGet=$('getGta').onclick;$('getGta').onclick=async()=>{await oldGet();await refresh();};
 const oldSettings=$('settingsOpen').onclick;$('settingsOpen').onclick=()=>{oldSettings();refresh();};
 window.addEventListener('focus',()=>{if($('getGtaDialog').open||$('settings').open)refresh();});
 window.addEventListener('twist-setup-confirmed',()=>refresh());
 window.addEventListener('twist-console-state',e=>{if(last)last.status=e.detail;});
 setInterval(()=>{if(($('getGtaDialog').open||$('settings').open)&&!['starting','running'].includes(last?.status?.status))refresh();},2000);
 refresh();
})();
