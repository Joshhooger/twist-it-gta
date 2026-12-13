'use strict';
const assert=require('assert'),{ConsoleTransfer}=require('../app/console-transfer.cjs');
(async()=>{
 const t=new ConsoleTransfer({root:'/tmp/fixture-transfer',appData:'/tmp/fixture-app',engine:{}});let calls=0,routes,complete;
 t.installed=()=>({asar:'fixture',resources:'fixture'});t.config=()=>({});t.requireModule=()=>({discoveryRoutes:()=>[{bind:'10.0.0.2',target:'10.0.0.255'}]});
 const valid={host:'192.168.1.20',hostId:'001122334455',firmware:'01000000',name:'Fixture'};
 t.run=async(i,args)=>{calls++;routes=JSON.parse(args[args.indexOf('--routes')+1]);return new Promise(r=>complete=r);};
 const p=t.discover({address:valid.host}),q=t.discover({address:valid.host});assert.equal(calls,1);assert.deepEqual(routes,[{bind:'',target:valid.host}]);complete({consoles:[valid,{...valid,host:'192.168.1.21'}]});assert.equal((await p).length,1);await q;
 for(const address of ['https://example.com','8.8.8.8','127.0.0.1','192.168.1.255','bad'])await assert.rejects(t.discover({address}));
 t.consoles[0].seen=0;const stale=t.currentConsole(valid.hostId);assert.deepEqual(routes,[{bind:'',target:valid.host}]);complete({consoles:[valid]});assert.equal((await stale).hostId,valid.hostId);
 const reset=t.discover({address:''});assert.deepEqual(routes,[{bind:'10.0.0.2',target:'10.0.0.255'}]);complete({consoles:[]});await reset;
 console.log('PASS directed route, concurrent-click coalescing, response source filter, invalid/public IP refusal, directed stale-console refresh and automatic discovery reset; no network');
})().catch(e=>{console.error(e);process.exitCode=1;});
