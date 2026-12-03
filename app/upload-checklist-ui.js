(()=>{
 const panel=document.getElementById('uploadPrompt');panel.querySelector('strong').textContent='On your PS5 — follow these steps';
 const list=document.createElement('ol');list.id='uploadChecklist';
 for(const text of ['Open Settings → System → System Software → Data Transfer.','Choose Continue, then select Twist It GTA - Garlic as the source.','Follow the PS5 prompts and start the transfer.','If asked to press the SOURCE power button, wait: Twist It handles it automatically. Do not press your PS5 power button.','Keep Twist It open until transfer completion. The PS5 may reboot.']){const li=document.createElement('li');li.textContent=text;list.append(li);}
 panel.append(list);
 let wasRunning=false;window.addEventListener('twist-console-state',e=>{const s=e.detail;const running=s.direction==='upload'&&['starting','running'].includes(s.status);if(running&&!wasRunning)panel.scrollIntoView({block:'start',behavior:'smooth'});wasRunning=running;});
 const agree=document.getElementById('consoleAgree');const preparation=document.createElement('section');preparation.className='card';preparation.id='uploadPreparation';
 preparation.innerHTML='<h3>Before starting: prepare the receiving PS5</h3><p>Keep a backup first. On the receiving PS5, open Settings → Saved Data and Game/App Settings → Saved Data (PS5) → Upload or Delete from Console Storage → Delete. Select GTA VI saved data for the receiving player and delete it before transfer. Existing saved data can make the transfer fail.</p><p>Leave the GTA VI game installation and other players’ saves alone. Twist It does not delete anything on the console.</p>';
 agree.closest('label').before(preparation);
})();
