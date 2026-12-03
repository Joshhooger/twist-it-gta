(()=>{
 const $=id=>document.getElementById(id),dialog=$('geminiSetupDialog');let busy=false,returnToSettings=false;
 const call=async(op,q={})=>{const r=await window.gta.run(op,q);if(!r.ok)throw Error(r.error);return r.data;};
 function open(){returnToSettings=$('settings').open;if(returnToSettings)$('settings').close();$('geminiDone').hidden=true;$('geminiEnableOnline').checked=$('onlineConsent').checked;$('geminiSetupStatus').textContent='Start with step 1. You use your own Google account and key.';dialog.showModal();}
 $('geminiSetupOpen').onclick=open;$('geminiSetupAssistant').onclick=open;
 $('geminiOpenGoogle').onclick=async()=>{try{await call('geminiOpenKeyPage');$('geminiSetupStatus').textContent='Google opened in your browser. Sign in, accept its terms if asked, then copy your API key and return here.';}catch(e){$('geminiSetupStatus').textContent=e.message;}};
 async function test(paste){
  if(busy)return;busy=true;$('geminiDone').hidden=true;for(const id of ['geminiPasteTest','geminiTypedTest','geminiSetupClose'])$(id).disabled=true;$('geminiSetupStatus').textContent='Testing one tiny request with Google. No save data is sent…';
  try{const r=await call('geminiTestKey',paste?{paste:true}:{key:$('geminiSetupKey').value});$('geminiSetupStatus').textContent=r.message;
   if(r.ok){$('geminiSetupKey').value='';$('geminiKey').value='';$('keyState').textContent='Gemini: tested and ready for this session.';
    if($('geminiEnableOnline').checked){$('onlineConsent').checked=true;$('geminiSetupStatus').textContent+=' Online Assistant is enabled.';}
    else $('geminiSetupStatus').textContent+=' Tick the online Assistant option below if you want online answers.';
    $('geminiDone').hidden=false;
   }
  }catch(e){$('geminiSetupStatus').textContent=e.message;}finally{busy=false;for(const id of ['geminiPasteTest','geminiTypedTest','geminiSetupClose'])$(id).disabled=false;}
 }
 $('geminiPasteTest').onclick=async()=>{try{const r=await call('geminiPasteKey');$('geminiSetupKey').value=r.key;$('geminiSetupStatus').textContent='Key pasted. Click Test my key.';}catch(e){$('geminiSetupStatus').textContent='Clipboard does not contain a valid key. Click the key box and paste your key there, then Test my key.';}finally{$('geminiSetupKey').focus();}};$('geminiTypedTest').onclick=()=>test(false);
 $('geminiTypedTest').after($('geminiSetupStatus'));
 $('geminiEnableOnline').onchange=async()=>{if(!$('geminiEnableOnline').checked){$('onlineConsent').checked=false;return;}try{const r=await call('geminiKeyStatus');if(r.tested)$('onlineConsent').checked=true;}catch{}};
 function close(){if(busy)return;$('geminiSetupKey').value='';dialog.close();if(returnToSettings)$('settings').showModal();}
 $('geminiSetupClose').onclick=close;$('geminiDone').onclick=close;
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else $('geminiSetupKey').value='';});
})();
