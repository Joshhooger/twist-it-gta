// Run on a local decrypted JSAV copy. All edits stay in memory.
const fs=require('fs'),path=require('path'),assert=require('assert');
const Cars=require(path.resolve('app/cars/gta6-cars.js')),lib=JSON.parse(fs.readFileSync('app/cars/car_library.json'));
const original=new Uint8Array(fs.readFileSync(process.argv[2]));
const native=new Function(fs.readFileSync('app/cars/native/native-street.bundle.js','utf8')+';return NativeStreet;')();
const col=(o,k)=>o[k]?.$data??o[k],key='$0xb4bfeab1',veh='$0x6ebbccb1';function rows(s){const group=s.blocks[3]['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41'][0],t=group[veh],map=new Map();for(const row of s.carRows())map.set(String(col(t,key)[row].r),JSON.stringify(Object.fromEntries(Object.keys(t).map(k=>[k,col(t,k)[row]?.r??col(t,k)[row]]))));return map;}
const before=Cars.open(original,lib),oldRows=rows(before),oldBlobs=before.cars.map(x=>JSON.stringify(x)),baseline=before.validate(),results=[];
for(const name of ['Enforcer Coquette','Landstalker XL','Rhino Tank']){const r=native.addStreetVehicles(Cars,original.slice(),lib,[name]);assert.equal(r.added.length,1,r.skipped.join('; '));const after=Cars.open(r.bytes,lib),newRows=rows(after);for(const [id,text] of oldRows)assert.equal(newRows.get(id),text,'Existing car inventory changed');assert.deepEqual(after.cars.slice(0,oldBlobs.length).map(x=>JSON.stringify(x)),oldBlobs,'Existing car packed record changed');assert.deepEqual(after.validate(),baseline,'New validation issue');assert.equal(after.carRows().length,before.carRows().length+1);results.push({name,added:true,existingCarRowsUnchanged:true,existingCarBlobsUnchanged:true,newValidationIssues:0,newGarage:after.describeRow(after.carRows().at(-1)).garage});}
console.log(JSON.stringify({results}));
