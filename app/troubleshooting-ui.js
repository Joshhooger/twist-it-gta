(()=>{
 const $=id=>document.getElementById(id),panel=$('supportPanel');
 const call=async(op,q={})=>{const r=await window.gta.run(op,q);if(!r.ok)throw Error(r.error);return r.data;};
 async function refresh(){try{const r=await call('diagnosticsPreview');$('supportLogs').textContent=r.text;$('supportSummary').textContent=`${r.retainedFiles} retained log file(s). Keys and account details are removed. No saves are included.`;}catch(e){$('supportSummary').textContent=e.message;}}
 panel.addEventListener('toggle',()=>{if(panel.open)refresh();});$('refreshSupport').onclick=refresh;
 const home=panel.parentElement;window.twistSupport={open:()=>{if($('settings').open)$('settings').close();$('supportDialogBody').append(panel);panel.open=true;$('supportDialog').showModal();refresh();}};
 $('supportOpen').onclick=()=>window.twistSupport.open();$('supportClose').onclick=()=>{$('supportDialog').close();home.append(panel);};
 $('supportDialog').addEventListener('close',()=>{if(panel.parentElement!==home)home.append(panel);});
 $('exportSupport').onclick=async()=>{try{const r=await call('diagnosticsExport',{notes:$('supportNotes').value});if(r)$('supportSummary').textContent='Saved support ZIP: '+r.output+'. Send that ZIP to the tester or EarthOnion. Nothing was uploaded.';}catch(e){$('supportSummary').textContent=e.message;}};
 window.addEventListener('error',e=>call('diagnosticEvent',{message:e.message,where:'renderer'}).catch(()=>{}));
 window.addEventListener('unhandledrejection',e=>call('diagnosticEvent',{message:String(e.reason?.message||e.reason),where:'renderer.promise'}).catch(()=>{}));
})();
