'use strict';
const REPO='Joshhooger/twist-it-gta';
const API=`https://api.github.com/repos/${REPO}/releases/latest`;
function version(value){const m=/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(String(value));return m?m.slice(1).map(Number):null;}
function newer(a,b){const x=version(a),y=version(b);if(!x||!y)return false;for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}return false;}
function select(release,current){
 if(!release||release.draft||release.prerelease||!newer(release.tag_name,current))return {available:false,current};
 const prefix=`https://github.com/${REPO}/releases/`;
 const valid=url=>{try{const u=new URL(url);return u.href.startsWith(prefix)&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}};
 const asset=(Array.isArray(release.assets)?release.assets:[]).find(a=>/^Twist-It-GTA-[A-Za-z0-9._-]*Setup\.exe$/i.test(a.name)&&a.state==='uploaded'&&a.size>0&&valid(a.browser_download_url)&&a.browser_download_url.startsWith(prefix+'download/'));
 const patch=(release.assets||[]).find(a=>a.name===`Twist-It-GTA-${release.tag_name.replace(/^v/,'')}-from-${current}-update.json`&&a.state==='uploaded'&&a.size>0&&a.size<600000&&valid(a.browser_download_url)&&a.browser_download_url.startsWith(prefix+'download/'));
 if(!asset&&!patch)return {available:false,current};
 return {available:true,current,version:release.tag_name.replace(/^v/,''),notes:String(release.body||'').slice(0,6000),downloadUrl:asset?.browser_download_url||null,assets:release.assets};
}
function createChecker({current,fetcher=globalThis.fetch,now=Date.now}){
 let cached=null,checkedAt=0,pending=null;
 async function check(){
  if(cached&&now()-checkedAt<60000)return cached;
  if(pending)return pending;
  pending=(async()=>{
   const response=await fetcher(API,{headers:{Accept:'application/vnd.github+json','User-Agent':'Twist-It-GTA-update-check'},redirect:'error',signal:AbortSignal.timeout(10000)});
   if(response.status===404)return {available:false,current};
   if(!response.ok)throw Error('Could not check GitHub for updates. Try again later.');
   const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.length;if(size>512*1024)throw Error('GitHub update response was too large.');chunks.push(chunk);}
   return select(JSON.parse(Buffer.concat(chunks).toString('utf8')),current);
  })().then(result=>{cached=result;checkedAt=now();return result;}).finally(()=>{pending=null;});
  return pending;
 }
 async function download(open){const result=await check();if(!result.available||!result.downloadUrl)throw Error('No newer Windows installer is available. Use the verified small update if offered.');await open(result.downloadUrl);return {opened:true};}
 return {check,download};
}
module.exports={version,newer,select,createChecker};
