window.twistJobText=function(j){
 if(j.status==='abandoned')return j.error||'Stopped waiting here. The remote job may still run.';
 const elapsed=j.started?Math.max(0,Math.floor((Date.now()-Date.parse(j.started))/1000)):0;
 const p=j.progress;const upload=p?.total?` · ${Math.round((p.sent||0)/1048576)} / ${Math.round(p.total/1048576)} MB uploaded to GarlicSaves`:'';
 const age=j.lastChecked?' · checked '+Math.max(0,Math.floor((Date.now()-Date.parse(j.lastChecked))/1000))+'s ago':'';
 if(j.pollError)return 'Status check failed: '+(/No such file|ENOENT|FileNotFoundError/.test(j.pollError)?'Could not read or write a local working file. Full details are in Troubleshooting.':j.pollError)+' Last known state: '+j.status+'. Existing job retained; do not submit again.';
 if(j.operation==='cloudrepair')return (j.error||(j.ready?'Cloud repair complete':j.phase==='decrypting'?'Opening your save for cloud repair':'Checking and encrypting your save'))+upload+' · '+elapsed+'s elapsed'+age;
 return (j.error||({submitting:p?.stage==='creating-job'?'Upload complete; requesting decrypt job':'Uploading save to GarlicSaves',queued:'Queued at GarlicSaves — waiting for a worker',processing:'GarlicSaves is unlocking your save',done:j.ready?'Complete':'Preparing returned file',failed:'Failed','submission-uncertain':'Submission needs review — do not submit again'}[j.status]||j.status))+upload+' · '+elapsed+'s elapsed'+age;
};
