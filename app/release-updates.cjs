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
 // Windows: fetch the installer from the release itself, check it, and save it so the app can start it.
 // Before this, the button only opened the browser, and people expected it to install by itself.
 async function saveInstaller({dir,fsImpl=require('fs'),pathImpl=require('path')}){
  const result=await check();if(!result.available||!result.downloadUrl)throw Error('No newer Windows installer is available. Use the verified small update if offered.');
  const asset=(result.assets||[]).find(a=>a.browser_download_url===result.downloadUrl);
  if(!asset||!Number.isSafeInteger(asset.size)||asset.size<1||asset.size>1024*1024*1024||!/^[A-Za-z0-9._-]+\.exe$/.test(asset.name))throw Error('The installer details from GitHub are incomplete.');
  let expected=null;const sums=(result.assets||[]).find(a=>a.name==='SHA256SUMS.txt'&&a.state==='uploaded'&&a.size>0&&a.size<65536&&releaseURL(a.browser_download_url));
  if(sums){for(const line of (await readAsset(fetcher,sums.browser_download_url,65536)).toString('utf8').split(/\r?\n/)){const m=/^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line.trim());if(m&&m[2].trim()===asset.name)expected=m[1].toLowerCase();}}
  const bytes=await readAsset(fetcher,asset.browser_download_url,asset.size);
  if(bytes.length!==asset.size)throw Error('The installer download was incomplete.');
  const digest=require('crypto').createHash('sha256').update(bytes).digest('hex');
  if(expected&&digest!==expected)throw Error('The installer download failed its checksum.');
  fsImpl.mkdirSync(dir,{recursive:true});const file=pathImpl.join(dir,asset.name),part=file+'.part';
  fsImpl.writeFileSync(part,bytes);fsImpl.renameSync(part,file);
  return {file,version:result.version,sha256:digest,checksumListed:!!expected};
 }
 return {check,download,saveInstaller};
}
const DOWNLOAD_HOSTS=['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'];
function releaseURL(url){try{const u=new URL(url);return u.href.startsWith(`https://github.com/${REPO}/releases/download/`)&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}}
async function readAsset(fetcher,url,max){
 if(!releaseURL(url))throw Error('Unexpected installer address.');
 const r=await fetcher(url,{redirect:'follow',signal:AbortSignal.timeout(600000),headers:{'User-Agent':'Twist-It-GTA-update'}});
 if(!r.ok)throw Error('The installer download failed. Check your connection and try again.');
 if(r.url){const u=new URL(r.url);if(u.protocol!=='https:'||!DOWNLOAD_HOSTS.includes(u.hostname))throw Error('Unexpected installer download host.');}
 const chunks=[];let n=0;for await(const c of r.body){n+=c.length;if(n>max)throw Error('The installer download is larger than expected.');chunks.push(c);}
 return Buffer.concat(chunks);
}
module.exports={version,newer,select,createChecker};
