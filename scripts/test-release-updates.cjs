'use strict';
const assert=require('node:assert/strict');
const {newer,select,createChecker}=require('../app/release-updates.cjs');
const url='https://github.com/Joshhooger/twist-it-gta/releases/download/v2.3.0/Twist-It-GTA-2.3.0-Setup.exe';
const release={tag_name:'v2.3.0',body:'Changes',assets:[{name:'Twist-It-GTA-2.3.0-Setup.exe',state:'uploaded',size:100,browser_download_url:url}]};
(async()=>{
 assert(newer('2.10.0','2.9.9'));assert(!newer('2.2.1','2.2.1'));assert(!newer('2.2.0','2.2.1'));assert(!newer('2.3.0-beta.1','2.2.1'));
 assert.equal(select(release,'2.2.1').downloadUrl,url);
 for(const edit of [{draft:true},{prerelease:true},{tag_name:'bad'},{assets:[]},{assets:[{...release.assets[0],browser_download_url:'https://evil.invalid/Setup.exe'}]},{assets:[{...release.assets[0],browser_download_url:url+'?redirect=bad'}]}])assert(!select({...release,...edit},'2.2.1').available);
 let calls=0,opened='';const checker=createChecker({current:'2.2.1',fetcher:async()=>{calls++;return new Response(JSON.stringify(release));}});
 const results=await Promise.all([checker.check(),checker.check()]);assert(results.every(r=>r.available));assert.equal(calls,1);
 await checker.download(async u=>opened=u);assert.equal(opened,url);assert.equal(calls,1);
 const offline=createChecker({current:'2.2.1',fetcher:async()=>{throw Error('offline');}});await assert.rejects(offline.check());
 const unpublished=createChecker({current:'2.2.1',fetcher:async()=>new Response('',{status:404})});assert(!(await unpublished.check()).available);
 await assert.rejects(unpublished.download(()=>{throw Error('Must not open');}),/No newer/);
 const oversized=createChecker({current:'2.2.1',fetcher:async()=>new Response('x'.repeat(512*1024+1))});await assert.rejects(oversized.check(),/too large/);
 console.log('Release checks passed: versions, stable-only selection, approved installer URL, deduplication/cache, offline/404/oversize, download gating. No network requests.');
})().catch(e=>{console.error(e);process.exitCode=1;});
