'use strict';
const crypto=require('crypto'),Cars=require('./cars/gta6-cars.js'),{carNames}=require('./car-names.cjs'),path=require('path');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
function captureCar(save,row){
 const previous=save.carRows,library=save.lib;
 try{save.carRows=()=>[row];save.lib={...library,cars:[]};const list=save.harvest();if(list.length!==1)throw Error('This vehicle cannot be copied safely');return list[0];}
 finally{save.carRows=previous;save.lib=library;}
}
function validContext(engine,p){
 const source=engine.get(p.sourceId),target=engine.get(p.targetId);
 engine.viewable(source,p.sourceMember);engine.editable(target,p.targetMember);
 if(engine.busy(source)||source.revision!==p.sourceRevision||target.revision!==p.targetRevision||source.current!==p.sourceFile||target.current!==p.targetFile)throw Error('A save changed or is processing. Compare again before copying.');
 return {source,target};
}
module.exports={
 async compareRead(q){
  const source=this.get(q.sourceId),target=this.get(q.targetId);
  this.viewable(source,q.sourceMember);this.editable(target,q.targetMember);
  if(this.busy(source))throw Error('Wait for the source save to finish processing');
  if(source.id===target.id&&q.sourceMember===q.targetMember)throw Error('Choose two different files or slots');
  const context={sourceId:source.id,targetId:target.id,sourceMember:q.sourceMember,targetMember:q.targetMember,sourceRevision:source.revision,targetRevision:target.revision,sourceFile:source.current,targetFile:target.current};
  const sourceBytes=await this.read(source,q.sourceMember),targetBytes=await this.read(target,q.targetMember);
  const data=await this.backend({op:'compare_read',input:target.current,member:q.targetMember,source_input:source.current,source_member:q.sourceMember});
  const entries=data.entries,recipes=new Map();
  try{
   const donor=Cars.open(sourceBytes,this.lib(source)),dest=Cars.open(targetBytes,this.lib(target));
   const destRows=dest.carRows().map(row=>dest.describeRow(row)),reference=destRows.find(r=>r.hasData&&r.garage==='0');
   const names=carNames(sourceBytes,this.lib(source),path.join(__dirname,'cars/native/native-street.bundle.js'));
   for(const row of donor.carRows()){
    const info=donor.describeRow(row);if(!info.hasData)continue;
    let recipe;try{recipe=captureCar(donor,row);}catch(e){data.warnings.push(info.name+': '+e.message);continue;}
    const id='Vehicles:'+info.carId,label=names.get(String(info.carId))?.name||info.name;
    recipe={...recipe,key:'compare-'+info.carId,name:label,street:true};recipes.set(id,recipe);
    const owned=destRows.filter(r=>String(r.model)===String(info.model)).length;
    entries.unshift({id,category:'Vehicles',label,source:'One saved vehicle',target:owned+' of this model owned',different:true,copyable:!!reference&&destRows.length<40,reason:!reference?'Destination needs one existing street vehicle':destRows.length>=40?'Destination is at the 40-vehicle phone limit':'',detail:'Adds another copy with this car’s appearance. Trunk contents stay behind.'});
   }
  }catch(e){data.warnings.push('Vehicles: '+e.message);}
  validContext(this,context);
  const token=crypto.randomUUID();this.comparisons??=new Map();if(this.comparisons.size>=10)this.comparisons.delete(this.comparisons.keys().next().value);
  this.comparisons.set(token,{...context,sourceHash:digest(sourceBytes),targetHash:digest(targetBytes),entries,recipes});
  return {token,source:{id:source.id,name:source.name,member:q.sourceMember,revision:source.revision},target:{id:target.id,name:target.name,member:q.targetMember,revision:target.revision},entries,warnings:data.warnings};
 },
 async compareApply(q){
  if(q.accepted!==true)throw Error('Review and accept the destination changes first');
  const p=this.comparisons?.get(q.token);if(!p)throw Error('Compare the saves again first');
  if(!Array.isArray(q.items)||!q.items.length||q.items.length>100||new Set(q.items).size!==q.items.length)throw Error('Select 1 to 100 distinct items');
  const byId=new Map(p.entries.map(r=>[r.id,r]));if(q.items.some(id=>!byId.get(id)?.copyable))throw Error('A selected item is not supported for copying');
  const {source,target}=validContext(this,p),sourceBytes=await this.read(source,p.sourceMember),targetBytes=await this.read(target,p.targetMember);
  if(digest(sourceBytes)!==p.sourceHash||digest(targetBytes)!==p.targetHash)throw Error('Save contents changed. Compare again.');
  let bytes=targetBytes;const vehicleIds=q.items.filter(id=>id.startsWith('Vehicles:')),report=[];
  if(vehicleIds.length){
   let save=Cars.open(bytes,this.lib(target));const beforeProblems=new Set(save.validate());
   if(save.carRows().length+vehicleIds.length>40)throw Error('These copies exceed the 40-vehicle phone limit');
   const reference=save.carRows().find(row=>{const r=save.describeRow(row);return r.garage==='0'&&r.hasData;});
   if(reference===undefined)throw Error('Destination needs an existing street vehicle');
   const template=captureCar(save,reference),library={...this.lib(target),cars:[...this.lib(target).cars]};
   for(const id of vehicleIds){
    const item={...p.recipes.get(id),source:template.source};library.cars.push(item);
    save=Cars.open(bytes,library);save.addCar(item.key,null);bytes=save.toBytes();
    report.push({item:byId.get(id).label,before:byId.get(id).target,after:'Added a separate vehicle'});
   }
   if(Cars.open(bytes,library).validate().some(x=>!beforeProblems.has(x)))throw Error('Copied vehicles failed the inventory checks');
  }
  const items=q.items.filter(id=>!id.startsWith('Vehicles:'));
  const request={input:target.current,member:p.targetMember,output:this.out(target)};
  const r=items.length?await this.backend({...request,op:'compare_apply',source_input:source.current,source_member:p.sourceMember,items,accepted:true,base_data:Buffer.from(bytes).toString('base64')}):await this.backend({...request,op:'replace_bytes',data:Buffer.from(bytes).toString('base64')});
  validContext(this,p);this.comparisons.delete(q.token);
  return {...await this.commit(target,r.output,'Copied '+q.items.length+' selected items from '+source.name,r,()=>validContext(this,p)),report:[...report,...(Array.isArray(r.report)?r.report:[])]};
 }
};
