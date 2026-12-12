(()=>{
 const box=document.createElement('section');box.id='transferActivity';box.className='card';box.setAttribute('aria-live','polite');
 const title=document.createElement('h3');title.textContent='What is happening right now';const current=document.createElement('p');current.textContent='Transfer has not started.';const list=document.createElement('ol');box.append(title,current,list);
 document.getElementById('consoleLogs').closest('details').before(box);
 const instructions=document.createElement('button');instructions.className='quiet';instructions.textContent='Show PS5 instructions';instructions.hidden=true;box.append(instructions);
 const wait=document.createElement('p');wait.textContent='WAIT — DO NOT START ANOTHER JOB';wait.hidden=true;box.prepend(wait);
 const seen=new Set();let entries=[],previous='idle',searchSeen=false,manualInstructions=false,ignoreHistoric=false;
 instructions.onclick=()=>{manualInstructions=!manualInstructions;document.getElementById('uploadPrompt').hidden=!manualInstructions;instructions.textContent=manualInstructions?'Hide PS5 instructions':'Show PS5 instructions';if(manualInstructions)document.getElementById('uploadPrompt').scrollIntoView({block:'start',behavior:'smooth'});};
 window.addEventListener('twist-transfer-reviewing',()=>{ignoreHistoric=true;seen.clear();entries=[];list.replaceChildren();wait.hidden=true;current.textContent='Transfer has not started. Review the destination, then start when ready.';});
 window.addEventListener('twist-console-state',e=>{const s=e.detail;if(ignoreHistoric){if(['starting','running'].includes(s.status))ignoreHistoric=false;else return;}if(s.direction!=='upload')return;if(s.status==='starting'&&previous!=='starting'){seen.clear();entries=[];searchSeen=false;manualInstructions=false;document.getElementById('consoleTransfer').dataset.ps5Searching='false';}previous=s.status;
  const running=['starting','running'].includes(s.status);wait.hidden=!running;
  if(running&&!searchSeen&&(s.logs||[]).some(line=>/\[ddp\].*SRCH|\[tcp\] connection from/.test(line))){searchSeen=true;document.getElementById('consoleTransfer').dataset.ps5Searching='true';box.scrollIntoView({block:'start',behavior:'smooth'});}
  if(running&&!searchSeen)document.getElementById('uploadPrompt').hidden=false;instructions.hidden=!searchSeen||!running;if(searchSeen&&running)document.getElementById('uploadPrompt').hidden=!manualInstructions;
  for(const line of s.logs||[]){if(seen.has(line))continue;seen.add(line);const text=window.twistTransferExplain(line);if(!text)continue;const last=entries.at(-1);if(last===text)continue;if(text.startsWith('Sending save data:')&&last?.startsWith('Sending save data:'))entries[entries.length-1]=text;else entries.push(text);}
  if(s.status==='done')current.textContent='Transfer completed according to GarlicTransfer. Let the PS5 finish, then load your save in game.';
  else if(s.status==='failed')current.textContent='The transfer stopped: '+s.message;
  else if(s.status==='cancelled')current.textContent='Transfer stopped on this PC. Check the PS5 before trying again.';
  else current.textContent=entries.at(-1)||s.message||'Waiting for your PS5.';
  entries=entries.slice(-10);list.replaceChildren();for(const text of entries){const li=document.createElement('li');li.textContent=text;list.append(li);}
 });
})();
