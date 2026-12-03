(()=>{
 const d=document.getElementById('getGtaDialog'),prompt=document.getElementById('downloadPrompt');
 const progress=document.createElement('section');progress.id='downloadProgress';progress.className='card';progress.setAttribute('role','status');d.querySelector('.dialog-heading').after(progress);
 const help=document.createElement('button');help.id='supportDuringDownload';help.className='quiet';help.textContent='Troubleshooting / Export logs';help.onclick=()=>window.twistSupport.open();d.querySelector('.dialog-heading').append(help);
 d.querySelector('.dialog-heading').after(prompt);prompt.style.position='sticky';prompt.style.top='0';prompt.style.zIndex='5';
 let lastPower=false;
 window.addEventListener('twist-console-state',e=>{const s=e.detail,power=s.prompt?.kind==='download-power';if(power&&!lastPower){d.scrollTop=0;prompt.scrollIntoView({block:'start'});}lastPower=power;});
 const previous=buttonState;buttonState=function(){previous();const j=active()?.jobs.at(-1);if(j&&!j.ready){const text=window.twistJobText(j);document.getElementById('decryptJobStatus').textContent=j.operation==='decrypt'?text:document.getElementById('decryptJobStatus').textContent;if(!['failed','rejected','abandoned'].includes(j.status))for(const id of ['decrypt','decryptQuick','encrypt','resign','sendPs5'])document.getElementById(id).disabled=true;}};
})();
