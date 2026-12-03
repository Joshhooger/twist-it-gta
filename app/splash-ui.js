const fill=document.getElementById('fill'),track=document.querySelector('.track'),message=document.getElementById('message');
window.startup.onProgress(value=>{fill.style.width=value.percent+'%';track.setAttribute('aria-valuenow',value.percent);message.textContent=value.message;document.body.classList.toggle('failed',!!value.failed);});
document.getElementById('website').onclick=()=>window.startup.website();
document.getElementById('close').onclick=()=>window.startup.close();
