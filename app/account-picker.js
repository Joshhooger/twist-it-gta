// Never carry the last customer's chosen account into another file.
(()=>{
 const selected=new Map();let displayed=null;
 function refreshNote(){const source=active()?.consoleSource;const changed=source?.account&&($('customAccount').value||$('account').value!==source.account);$('capturedAccount').textContent=source?.account?`Found ${source.name} on your PS5. ${changed?'You changed the destination—check the player above.':'Already selected. No account ID to type.'}`:'Choose a saved player, or use Add another player. A PSN account ID is different from an API key.';}
 renderAccounts=function(){
  const s=active();if(!s)return;const select=$('account'),input=$('customAccount');
  const remembered=selected.get(s.id),source=s.consoleSource,owners=[...new Set((s.summary.accounts||[]).map(a=>a.account_id).filter(Boolean))];
  select.replaceChildren();option(select,'','Choose the player');
  for(const p of profiles)option(select,p.id,p.name);
  if(source?.account&&!profiles.some(p=>p.id===source.account))option(select,source.account,'Downloaded player: '+source.name);
  for(const id of owners)if(![...select.options].some(o=>o.value===id))option(select,id,'Save owner · …'+id.slice(-4));
  const fallback=source?.account||(owners.length===1?owners[0]:'');
  select.value=remembered?.account&&[...select.options].some(o=>o.value===remembered.account)?remembered.account:fallback;
  input.value=remembered?.custom||'';displayed=s.id;
  const note=$('capturedAccount'),copy=$('copyAccount');
  refreshNote();
  copy.hidden=!source?.account;copy.onclick=()=>navigator.clipboard.writeText(source.account).then(()=>status('Account ID copied.'));
 };
 $('account').addEventListener('change',()=>{$('customAccount').value='';selected.set(activeId,{account:$('account').value,custom:''});refreshNote();window.dispatchEvent(new Event('twist-account-changed'));buttonState();});
 $('customAccount').addEventListener('input',()=>{selected.set(activeId,{account:$('account').value,custom:$('customAccount').value});refreshNote();window.dispatchEvent(new Event('twist-account-changed'));buttonState();});
 window.addEventListener('twist-transfer-account',e=>{const r=e.detail;if(!r||r.id!==activeId||!/^(?!0{16}$)[0-9a-f]{16}$/i.test(r.account))return;const account=r.account.toLowerCase();if(!profiles.some(p=>p.id.toLowerCase()===account))profiles.push({id:account,name:'PS5 player: '+r.user});selected.set(activeId,{account,custom:''});renderAccounts();window.dispatchEvent(new Event('twist-account-changed'));buttonState();});
 const previous=buttonState;buttonState=function(){previous();const s=active();$('resign').title=s?.format==='encrypted'&&s.signedAccount===targetAccount().toLowerCase()?'Encryption used this destination. You can still run an explicit resign job.':'';};
})();
