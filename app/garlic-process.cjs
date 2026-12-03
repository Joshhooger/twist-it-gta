'use strict';
const cp=require('child_process');let cached=null,until=0;
function inspect(){
 if(process.platform!=='win32')return {running:false,visible:false,count:0};
 if(Date.now()<until)return cached;
 try{const out=cp.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"@(Get-Process -Name GarlicTransfer -ErrorAction SilentlyContinue | Select-Object Id,MainWindowHandle) | ConvertTo-Json -Compress"],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();const parsed=out?JSON.parse(out):[];const rows=Array.isArray(parsed)?parsed:[parsed];cached={running:rows.length>0,visible:rows.some(r=>Number(r.MainWindowHandle)!==0),count:rows.length};}catch{cached={running:true,visible:false,count:0,unknown:true};}
 until=Date.now()+1500;return cached;
}
module.exports={inspect};
