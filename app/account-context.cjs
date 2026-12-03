'use strict';
const valid=s=>typeof s==='string'&&/^(?!0{16}$)[0-9a-f]{16}$/i.test(s);
function signedAccount(s){
 if(!s.summary.encrypted_containers)return null;
 const job=(s.jobs||[]).findLast(j=>j.status==='done'&&j.operation!=='decrypt'&&j.output===s.current&&valid(j.account));
 if(job)return job.account.toLowerCase();
 if(s.current===s.original&&valid(s.consoleSource?.account))return s.consoleSource.account.toLowerCase();
 return null;
}
module.exports={signedAccount,valid};
