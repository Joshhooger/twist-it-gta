'use strict';
// Display names for owned cars, taken from the car itself rather than its
// (possibly borrowed) inventory ID: Standouts by their nickname label, everything
// else by the model hash stored in the car's own record (block 16, offset 20).
const fs=require('fs');
let standoutByLabel=null;
function labels(bundlePath){
  if(standoutByLabel)return standoutByLabel;
  standoutByLabel=new Map();
  // Protected builds retain labels as data; never parse obfuscated JavaScript.
  try{const labels=JSON.parse(fs.readFileSync(require('path').join(require('path').dirname(bundlePath),'standout-labels.json'),'utf8'));for(const [name,id] of Object.entries(labels))standoutByLabel.set(Number(id)>>>0,name);return standoutByLabel;}catch{}
  try{const t=fs.readFileSync(bundlePath,'utf8');const m=t.match(/W2N=\{([^}]*)\}/);
    if(m)for(const x of m[1].matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*(\d+)/g))standoutByLabel.set(Number(x[2])>>>0,JSON.parse('"'+x[1]+'"'));}catch{}
  return standoutByLabel;
}
function blocks(b){const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);const n=dv.getUint32(8,true)+dv.getUint32(12,true);const out=[];
  for(let i=0;i<n;i++){const o=16+20*i;out.push(b.subarray(dv.getUint32(o+12,true),dv.getUint32(o+12,true)+dv.getUint32(o+16,true)));}return out;}
const dataOf=x=>x&&typeof x==='object'&&'$data' in x?x['$data']:x;
function carNames(bytes,lib,bundlePath){
  const out=new Map();
  try{
    const td=new TextDecoder();const bl=blocks(bytes);let vt=null,recs=null;
    for(const raw of bl){const t=td.decode(raw);
      if(!vt&&t.includes('"$0x6ebbccb1"')&&t.includes('"$0xd3f59a5e"')){const o=JSON.parse(t);vt=o['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41'][0]['$0x6ebbccb1'];}
      else if(!recs&&t.includes('"$0x7e56d644"')&&t.includes('"$0x74b31be3"')){const o=JSON.parse(t);recs=o['$0x7a47cb05']['$0x7e56d644']['$0x74b31be3'];}}
    if(!vt)return out;
    const modelOf=new Map(),recipeNames=new Map();
    for(const r of recs||[]){const d=dataOf(r['$0x08ccb621']);if(!Array.isArray(d)||d.length<24)continue;
      const m=((d[20]&255)|((d[21]&255)<<8)|((d[22]&255)<<16)|((d[23]&255)<<24))>>>0;modelOf.set(Number(r['$0x1b60404d'])>>>0,m);
      if(m===0x1044926f){
        const body=Uint8Array.from(d,x=>x&255),view=new DataView(body.buffer),id=Number(r['$0x1b60404d'])>>>0;
        if(view.getUint32(16,true)===0xbadbdc96)recipeNames.set(id,'Police Tempesta');
        else if(body.length>=42&&view.getUint32(26,true)===1){const count=view.getUint32(38,true);if(count<=512&&42+count*4<=body.length){const parts=new Set(Array.from({length:count},(_,i)=>view.getUint32(42+i*4,true)));if(parts.has(0xbae6a806)&&parts.has(0x454727a6))recipeNames.set(id,'Tempesta (police look)');}}
      }}
    const L=labels(bundlePath),names=(lib&&lib.names)||{};
    const variantNames=require('./cars/save-garage-variants.json').vehicles,configs=dataOf(vt['$0x851442d9'])||[];
    const cars=dataOf(vt['$0xd65b1f97']),n1=dataOf(vt['$0xb3d46c50'])||[];
    cars.forEach((c,i)=>{const id=Number(c)>>>0,model=modelOf.get(id);const w=Number(n1[i]||0)>>>0;
      const recorded=variantNames.find(v=>v.model===model&&v.config===(Number(configs[i])>>>0));
      let name=L.get(w)||recipeNames.get(id)||recorded?.name||null;
      if(!name&&model!=null&&names[String(model)])name=names[String(model)][0];
      const e={name,model:model==null?null:String(model),category:model!=null&&names[String(model)]?names[String(model)][1]:null};
      out.set(String(id),e);out.set(String(id|0),e);});
  }catch{}
  return out;
}
module.exports={carNames};
