'use strict';
// Read-only entry points only. Never queue an edit, transfer or donor operation.
(()=>{
 const readers=[
  ['loadPrebuiltOutfits'],['loadClothing'],['loadClothingCatalogue',['catalogueCharacter']],
  ['loadVehicleExtras'],['loadWeaponMods'],['loadAmmo'],['loadWeaponRemoval'],['loadGunFinishes'],
  ['loadLevels'],['loadBody'],['loadCharExtras'],['loadToolFlags'],['loadInventoryTools'],
  ['loadProgress'],['loadCompletion'],['loadCompendium'],['loadExtras'],['cheatCheck',['cheatScope']],
  ['statsSearch',[],'Search'],['runCheck'],['loadLooks',[],'Refresh',false]
 ].map(([id,fields=[],label='Refresh',automatic=true])=>({id,fields,label,automatic}));
 const attempted=new Map();let timer=null,running=false;
 const ready=()=>!!activeId&&!!member&&active()?.format==='decoded'&&!slot()?.error&&!active()?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));
 const key=reader=>JSON.stringify([activeId,member,active()?.revision,...reader.fields.map(id=>$(id)?.value)]);
 const visible=button=>button.getClientRects().length>0;
 function schedule(){if(timer!==null)return;timer=setTimeout(()=>{timer=null;pump();},30);}
 async function pump(){
  if(running||busy||!ready())return;
  const reader=readers.find(r=>{const b=$(r.id);return r.automatic&&b&&!b.disabled&&visible(b)&&attempted.get(r.id)!==key(r);});
  if(!reader)return;
  running=true;
  try{await $(reader.id).onclick({auto:true});}finally{running=false;schedule();}
 }
 for(const reader of readers){
  const button=$(reader.id);if(!button||typeof button.onclick!=='function')continue;
  const original=button.onclick;button.textContent=reader.label;
  const note=document.createElement('span');note.className='muted';note.setAttribute('role','status');note.setAttribute('aria-live','polite');note.style.marginLeft='8px';button.after(note);
  button.onclick=async function(event){
   if(busy||!ready())return null;
   const captured=key(reader);attempted.set(reader.id,captured);button.textContent='Loading…';note.textContent='Loading…';
   try{return await original.call(button,event);}finally{
    button.textContent=reader.label;note.textContent='';schedule();
   }
  };
 }
 const previousRender=render;render=function(){previousRender();schedule();};
 const previousShow=showTab;showTab=function(name){previousShow(name);schedule();};
 document.addEventListener('click',schedule);document.addEventListener('change',schedule);
 new MutationObserver(schedule).observe($('loaded'),{subtree:true,attributes:true,attributeFilter:['hidden']});
 schedule();
})();
