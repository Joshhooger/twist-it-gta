'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),crypto=require('crypto');
const G=require('../app/cars/gta6-cars.js'),lib=require('../app/cars/car_library.json'),data=require('../app/cars/save-garage-variants.json'),{carNames}=require('../app/car-names.cjs');
const native=new Function(fs.readFileSync(path.join(__dirname,'../app/cars/native/native-street.bundle.js'),'utf8')+';return NativeStreet;')();
const bytes=new Uint8Array(fs.readFileSync(process.argv[2])),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),originalHash=hash(bytes);
const arr=o=>o?.$data??o,number=n=>Number(n?.r??n),T0='$0xfc8f2620',T1='$0x6ebbccb1',ID='$0xb4bfeab1';
const before=G.open(bytes,lib),problems=before.validate(),oldBlobs=before.cars.map(e=>JSON.stringify(e));
const tableOf=(save,key)=>save.blocks[3]['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41'][0][key];
const originalRows=new Map([T0,T1].map(key=>[key,Array.from({length:before.tableLen(key)},(_,i)=>JSON.stringify(Object.fromEntries(Object.keys(tableOf(before,key)).map(k=>[k,before.col(key,k)[i]]))))]));
assert.equal(data.vehicles.length,6);
const pig=data.vehicles.find(v=>v.name==="Pig Police '95 Impaler SZ");assert.equal(pig.model,0xe3788bb1);assert.equal(pig.config,0xf28ebc27);assert.equal(pig.variant,0x40826429);assert.equal(pig.inventoryType,0x866fc728);assert.equal(pig.parts.length,169);assert(pig.parts.includes(0xc8351e9e));assert.equal(pig.modRows.length,6);const pigBytes=Buffer.alloc(pig.parts.length*4);pig.parts.forEach((p,i)=>pigBytes.writeUInt32LE(p,i*4));assert.equal(hash(pigBytes),'1c7da3331f1a78414be4bf658d177d2460b04814d19879c51a8db2c7515b57a7');
const results=[];
for(const recipe of data.vehicles){
 const choice=native.landPresets().find(v=>v.name===recipe.name);assert(choice&&choice.gameTested===false&&choice.supportNote.includes('in-game test'));
 const result=native.addStreetVehicles(G,bytes.slice(),lib,[recipe.name]);assert.deepEqual(result.added,[recipe.name],result.skipped.join('; '));
 const after=G.open(result.bytes,lib);assert.deepEqual(after.validate(),problems);assert.equal(after.carRows().length,before.carRows().length+1);
 assert.deepEqual(after.cars.slice(0,oldBlobs.length).map(e=>JSON.stringify(e)),oldBlobs);
 for(const [table,old] of originalRows)old.forEach((text,i)=>assert.equal(JSON.stringify(Object.fromEntries(Object.keys(tableOf(after,table)).map(k=>[k,after.col(table,k)[i]]))),text,'Existing inventory row changed'));
 const row=after.carRows().at(-1),info=after.describeRow(row),entry=after.entryFor(info.carId),body=Uint8Array.from(arr(entry['$0x08ccb621']),number),dv=new DataView(body.buffer);
 assert.equal(dv.getUint32(16,true),recipe.variant);assert.equal(dv.getUint32(20,true),recipe.model);assert.equal(dv.getUint32(38,true),recipe.parts.length);
 assert.deepEqual(Array.from({length:recipe.parts.length},(_,i)=>dv.getUint32(42+i*4,true)),recipe.parts);
 assert.equal(number(after.col(T1,'$0x851442d9')[row])>>>0,recipe.config);
 const uid=after.col(T1,ID)[row],parent=after.reg.findIndex(n=>String(n.r)===String(uid.r));assert(parent>=0);
 const children=[];for(let i=0;i<after.tableLen(T0);i++)if(number(after.col(T0,'$0xc5730137')[i])===parent)children.push({item:number(after.col(T0,'$0xbe8e255c')[i])>>>0,slot:number(after.col(T0,'$0x12ae4287')[i])>>>0,selected:String(after.col(T0,'$0x63b44f39')[i].r)==='true'});
 assert.deepEqual(children,recipe.modRows);assert.equal(carNames(result.bytes,lib).get(String(info.carId)).name,recipe.name);
 results.push({name:recipe.name,parts:recipe.parts.length,children:children.length,recordsPreserved:true,requiresGameTest:true});
}
assert.equal(hash(bytes),originalHash);assert.equal(hash(fs.readFileSync(process.argv[2])),originalHash);
console.log(JSON.stringify({results,originalUnchanged:true,networkJobs:0},null,2));
