'use strict';
(()=>{
 const $=id=>document.getElementById(id);let checking=false;
 const make=id=>{const box=document.createElement('section');box.id=id;box.className='card';box.setAttribute('role','status');const title=document.createElement('h3'),detail=document.createElement('p');box.append(title,detail);return box;};
 const setup=make('setupPairingStatus'),finish=make('finishPairingStatus');$('getGtaDialog').querySelector('.dialog-heading').after(setup);$('pane-finish').prepend(finish);const finishHost=()=>$('consoleChoice').value||active()?.consoleSource?.hostId||$('getGtaConsole').value;
 const controls=document.createElement('div');controls.className='row';
 const choose=document.createElement('select');choose.id='finishPairingConsole';choose.setAttribute('aria-label','PS5 to check pairing');
 const find=document.createElement('button');find.id='finishPairingFind';find.className='secondary';find.textContent='Find my PS5';
 const check=document.createElement('button');check.id='finishPairingCheck';check.className='secondary';check.textContent='Check pairing';
 const pair=document.createElement('button');pair.id='finishPairingPair';pair.textContent='Pair PS5';pair.hidden=true;
 controls.append(choose,find,check,pair);finish.append(controls);
 function syncChoices(){const host=finishHost(),rows=new Map();for(const id of ['consoleChoice','getGtaConsole'])for(const option of $(id).options)if(option.value)rows.set(option.value,option.textContent);choose.replaceChildren(new Option('Choose your PS5',''));for(const [id,name] of rows)choose.add(new Option(name,id));choose.value=rows.has(host)?host:'';check.disabled=!choose.value;}
 choose.onchange=async()=>{const host=choose.value;if(host&&!Array.from($('consoleChoice').options).some(o=>o.value===host))$('consoleChoice').add(new Option(choose.selectedOptions[0].textContent,host));$('consoleChoice').value=host;$('consoleChoice').dispatchEvent(new Event('change'));await refresh();};
 find.onclick=async()=>{find.disabled=true;try{await $('consoleFind').onclick();syncChoices();await refresh();}finally{find.disabled=false;}};
 check.onclick=()=>refresh();
 pair.onclick=async()=>{const host=choose.value;if(!host)return;await $('getGta').onclick();if(!Array.from($('getGtaConsole').options).some(o=>o.value===host))$('getGtaConsole').add(new Option(choose.selectedOptions[0].textContent,host));$('getGtaConsole').value=host;$('getGtaConsole').dispatchEvent(new Event('change'));await show(setup,host);$('builtInPair').scrollIntoView({block:'center'});$('builtInPair').focus();};
 async function show(box,hostId){
  if(box===finish){syncChoices();pair.hidden=true;}

  const title=box.querySelector('h3'),detail=box.querySelector('p');
  if(!hostId){title.textContent='PS5 pairing: choose your console';detail.textContent='Click Find my PS5 below, choose your console, then check its pairing.';box.dataset.paired='unknown';return;}
  const r=await window.gta.run('consolePairingStatus',{hostId});if(!r.ok){title.textContent='Pairing status unavailable';detail.textContent=r.error;box.dataset.paired='unknown';return;}
  const current=box===setup?$('getGtaConsole').value:finishHost();if(current!==hostId)return;
  const s=r.data;if(box===finish)pair.hidden=s.paired||s.state!=='unpaired';box.dataset.hostId=hostId;title.textContent=s.paired?'✓ Paired — '+s.console:s.message;title.style.color=s.paired?'#76df98':'';detail.textContent=s.detail||'Find your PS5 to check its pairing.';box.dataset.paired=String(s.paired);if(box===finish&&s.paired)detail.textContent+=' Review transfer checks the receiving PS5 and player before anything is sent.';
  if(box===setup){$('builtInPair').textContent=s.paired?'PS5 already paired':'Pair selected PS5';if(s.paired)$('builtInPair').disabled=true;}
 }
 async function refresh(){if(checking)return;checking=true;try{if($('getGtaDialog').open)await show(setup,$('getGtaConsole').value);if(!$('pane-finish').hidden)await show(finish,finishHost());}finally{checking=false;}}
 for(const id of ['getGtaConsole','consoleChoice'])$(id).addEventListener('change',()=>refresh());
 window.addEventListener('twist-console-plan',()=>{window.dispatchEvent(new Event('twist-transfer-reviewing'));refresh();});
 window.addEventListener('twist-console-state',e=>{if(e.detail.direction==='setup'&&e.detail.status==='done')refresh();});
 const open=$('sendPs5').onclick;$('sendPs5').onclick=async()=>{window.dispatchEvent(new Event('twist-transfer-reviewing'));await open();await refresh();};
 setInterval(()=>refresh().catch(()=>{}),1000);
 const fresh=document.createElement('button');fresh.id='startFreshTest';fresh.className='secondary';fresh.textContent='Restart in a fresh test';
 const help=document.createElement('p');help.textContent='Starts with blank sign-in, pairing, players and editor history. Your normal setup and saves are kept.';$('settings').append(fresh,help);
 fresh.onclick=async()=>{fresh.disabled=true;const r=await window.gta.run('startFreshTest');if(!r.ok){help.textContent=r.error;fresh.disabled=false;}};
 window.gta.run('freshTestStatus').then(r=>{if(!r.ok||!r.data.freshTest)return;const banner=document.createElement('p');banner.id='freshTestBanner';banner.setAttribute('role','status');banner.textContent='FRESH TEST — blank, separate setup. Your normal settings and saves are kept.';banner.className='muted';$('getGtaDialog').querySelector('.dialog-heading').after(banner);const label=document.querySelector('header .brand span');if(label){label.textContent+=' · FRESH TEST';label.style.color='#ff9c1a';}document.title+=' — Fresh Test';});
})();
