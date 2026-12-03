const {LIMIT}=require('./archive.cjs');
class ServiceError extends Error{constructor(message,status=0,retryAfter=0){super(message);this.status=status;this.retryAfter=retryAfter;}}
class Htos{
 constructor({key,fetcher=globalThis.fetch,base='https://garlicsaves.com',timeout=60000}){if(!key)throw Error('Add your personal GarlicSaves API key in Processing settings.');this.key=key;this.fetcher=fetcher;this.base=base;this.timeout=timeout;}
 async request(route,{method='GET',body,json=false,limit=1024*1024}={}){
  const signal=AbortSignal.timeout(this.timeout);let response;
  try{response=await this.fetcher(this.base+route,{method,body,signal,redirect:'error',headers:{'X-Worker-Key':this.key,...(json?{'Content-Type':'application/json'}:{})}});}catch{throw new ServiceError(method==='POST'?'Connection interrupted. The server may have received this request. Do not submit again until its job status is checked.':'Could not reach GarlicSaves. Retry checking this job later.');}
  if(!response.ok){let reason='';try{const parts=[];let size=0;for await(const c of response.body||[]){size+=c.length;if(size>16384)break;parts.push(c);}reason=String(JSON.parse(Buffer.concat(parts).toString('utf8')).error||'').split(this.key).join('[redacted]').slice(0,500);}catch{}const messages={401:'Your API key was not accepted.',403:'This key needs general save-job access enabled by GarlicSaves.',429:'GarlicSaves is busy. Wait before trying again.',404:'The job or result is no longer available.'};throw new ServiceError(messages[response.status]||`GarlicSaves returned error ${response.status}.`+(reason?' '+reason:''),response.status,Math.min(3600,Number(response.headers.get('retry-after'))||0));}
  if(Number(response.headers.get('content-length'))>limit){await response.body?.cancel();throw Error('Service response exceeds the safe size limit.');}
  const chunks=[];let length=0;if(response.body)for await(const c of response.body){length+=c.length;if(length>limit)throw Error('Service response exceeds the safe size limit.');chunks.push(c);}return Buffer.concat(chunks);
 }
 async json(route,opts){try{return JSON.parse((await this.request(route,opts)).toString('utf8'));}catch(e){if(e instanceof SyntaxError)throw Error('GarlicSaves returned an unreadable response.');throw e;}}
 async submit({operation,bytes,name='save.zip',account,platform,includeMetadata=true,onUpload=()=>{}}){
  if(!['decrypt','encrypt','resign'].includes(operation))throw Error('Unsupported processing operation.');
  const form=new FormData();form.set('operation',operation);if(account&&operation!=='decrypt')form.set('account_id',apiAccount(account,platform));if(platform==='ps5')form.set('platform','ps5');if(operation==='decrypt')form.set('include_sce_sys',String(includeMetadata));
  if(bytes.length>10*1024*1024){const size=10*1024*1024;const init=await this.json('/api/upload/init',{method:'POST',json:true,body:JSON.stringify({filename:name,total_size:bytes.length,chunk_size:size})});if(!validId(init.upload_id))throw Error('Service returned an invalid upload ID.');
   for(let i=0;i<Math.ceil(bytes.length/size);i++){await this.json(`/api/upload/${init.upload_id}/chunk/${i}`,{method:'POST',body:bytes.subarray(i*size,(i+1)*size)});onUpload(Math.min(bytes.length,(i+1)*size),bytes.length,'uploading');}
   await this.json(`/api/upload/${init.upload_id}/complete`,{method:'POST'});form.set('upload_ids',JSON.stringify([init.upload_id]));
  }else form.set('files',new Blob([bytes],{type:bytes[0]===0x50&&bytes[1]===0x4b?'application/zip':'application/octet-stream'}),name);
  onUpload(bytes.length,bytes.length,'creating-job');const job=await this.json('/api/v1/jobs',{method:'POST',body:form});if(!validId(job.job_id))throw Error('Service returned an invalid job ID.');return job.job_id;
 }
 status(id){if(!validId(id))throw Error('Invalid service job ID.');return this.json(`/api/v1/jobs/${id}`);}
 result(id){if(!validId(id))throw Error('Invalid service job ID.');return this.request(`/api/v1/jobs/${id}/result`,{limit:LIMIT});}
}
function validId(id){return typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);}
// Internal/display IDs are numeric hex (SFO ACCOUNT_ID decoded as uint64 LE).
// PS5 worker account_id_to_sfo_bytes copies supplied hex bytes directly into SFO.
// Encode numeric IDs as little-endian byte hex at this boundary, exactly once.
// The historical PS4 adapter is retained unchanged; this desktop submits PS5 jobs.
function apiAccount(value,platform='ps4'){const normal=require('./identity.cjs').account(value);return Buffer.from(normal,'hex').reverse().toString('hex');}
module.exports={Htos,ServiceError,validId,apiAccount};
