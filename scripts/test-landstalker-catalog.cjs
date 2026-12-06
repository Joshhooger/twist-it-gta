'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),{pathToFileURL}=require('url'),path=require('path');
(async()=>{
 const source=await import(pathToFileURL(path.resolve('app/cars/native/native-street.mjs')).href);
 const context={TextEncoder,TextDecoder,Uint8Array,DataView,console};vm.createContext(context);vm.runInContext(fs.readFileSync('app/cars/native/native-street.bundle.js','utf8'),context);
 for(const [name,api] of [['source',source],['bundle',context.NativeStreet]]){
  const rows=api.landPresets().filter(x=>x.name==='Landstalker XL');assert.equal(rows.length,1,name);assert.equal(rows[0].model,'3456868130');assert.equal(rows[0].category,'SUVs');
  assert(!api.aircraftPresets().some(x=>x.name==='Landstalker XL'));
 }
 assert.deepEqual(source.landPresets().map(x=>[x.name,x.model]),Array.from(context.NativeStreet.landPresets(),x=>[x.name,x.model]));
 console.log('Passed: Landstalker XL appears exactly once in source and shipped bundle; model/category agree; complete land-catalog names/models agree. No saves changed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
