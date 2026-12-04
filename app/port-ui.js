'use strict';
(()=>{
 let wardrobe=null,library=null,vehicle=null,tools=null;
 const filled=(select,rows)=>{const old=select.value;select.replaceChildren();for(const [value,label] of rows)option(select,String(value),label);if([...select.options].some(o=>o.value===old))select.value=old;};
 function donorSlots(){const donor=sessions.get($('clothingDonor').value);filled($('clothingDonorSlot'),(donor?.summary.saves||[]).filter(s=>!s.error).map(s=>[s.member,slotLabel(s)]));}
 function donors(){filled($('clothingDonor'),[['','Choose donor ZIP'],...[...sessions.values()].filter(s=>s.format==='decoded').map(s=>[s.id,s.name])]);donorSlots();}
 function libraryCurrent(){const donor=sessions.get($('clothingDonor').value);return library&&donor?.id===library._context.id&&donor.revision===library._context.revision&&$('clothingDonorSlot').value===library._context.member;}
 function choices(){
  const character=wardrobe?.characters?.find(c=>c.key===$('clothingCharacter').value);
  filled($('clothingTarget'),(character?.slots||[]).map(s=>[s.group,'Slot '+s.slot+' · '+s.name+' · '+s.pieces+' pieces']));
  const source=library?.characters?.find(c=>c.key===$('clothingCharacter').value);
  filled($('clothingSource'),(source?.slots||[]).filter(s=>s.label).map(s=>[s.group,s.name+' · '+s.pieces+' pieces']));
  review();
 }
 function review(){
  const character=wardrobe?.characters?.find(c=>c.key===$('clothingCharacter').value),target=character?.slots.find(s=>s.group===$('clothingTarget').value);
  const source=library?.characters?.find(c=>c.key===character?.key)?.slots.find(s=>s.group===$('clothingSource').value);
  $('clothingReview').textContent=target&&source&&libraryCurrent()?'Replace '+character.name+' slot '+target.slot+' ('+target.name+') with '+source.name+'. Other outfit slots stay as they are.':'Show your outfits and load a donor library to review an overwrite.';
  state();
 }
 function state(){
  const waiting=busy||!activeId||active()?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));
  for(const id of ['loadClothing','loadVehicleExtras','loadToolFlags'])$(id).disabled=waiting||!slot()||!!slot()?.error;
  $('loadClothingLibrary').disabled=waiting||!$('clothingDonorSlot').value;
  const ready=!waiting&&wardrobe&&samePanel(wardrobe._context)&&libraryCurrent()&&$('clothingAccept').checked;
  $('copyOutfit').disabled=!ready||!$('clothingTarget').value||!$('clothingSource').value;$('addClothing').disabled=!ready;
  $('grantToolFlags').disabled=waiting||!tools||!samePanel(tools._context)||!$('toolFlagsAccept').checked;
  for(const button of [...$('vehicleExtrasBody').querySelectorAll('button'),...$('carCareActions').querySelectorAll('button')])button.disabled=waiting||!vehicle||!samePanel(vehicle._context)||!$('vehicleExtrasAccept').checked||button.dataset.careOff==='true';
 }
 async function read(kind){const context=panelContext();if(!context.id||!context.member)throw Error('Choose a decoded save slot');const data=await api('portRead',{...context,kind});return samePanel(context)?{...data,_context:context}:null;}
 $('loadClothing').onclick=()=>act(async()=>{wardrobe=await read('clothing');if(wardrobe){filled($('clothingCharacter'),wardrobe.characters.map(c=>[c.key,c.name]));$('clothingSummary').textContent='10 saved outfit slots per character. Outfit groups are replaced whole; owned clothing is merged separately.';choices();}return null;},'Outfits read. Nothing changed.');
 $('loadClothingLibrary').onclick=()=>act(async()=>{const donor=sessions.get($('clothingDonor').value),selected=$('clothingDonorSlot').value;if(!donor||!selected)throw Error('Choose a decoded donor slot');const context={id:donor.id,member:selected,revision:donor.revision};const data=await api('portRead',{...context,kind:'clothing'});if(sessions.get(donor.id)?.revision!==context.revision)throw Error('Donor changed; try again');library={...data,_context:context};choices();return null;},'Donor outfit library loaded. Nothing changed.');
 $('clothingCharacter').onchange=choices;$('clothingTarget').onchange=review;$('clothingSource').onchange=review;$('clothingAccept').onchange=state;
 $('clothingDonor').onchange=()=>{library=null;donorSlots();review();};$('clothingDonorSlot').onchange=()=>{library=null;review();};
 function copy(kind){return act(async()=>{if(!$('clothingAccept').checked||!libraryCurrent()||!wardrobe)throw Error('Load and review the clothing change first');const target=checkedPanel(wardrobe._context);return api('portSet',{...target,kind,donorId:library._context.id,donorMember:library._context.member,donorRevision:library._context.revision,character:$('clothingCharacter').value,targetGroup:$('clothingTarget').value,donorGroup:$('clothingSource').value,repair:$('clothingRepair').checked,acknowledged:true});},kind==='outfit'?'Outfit copied. Other outfit slots retained.':'Clothing merged. Original and undo retained.');}
 $('copyOutfit').onclick=()=>copy('outfit');$('addClothing').onclick=()=>copy('clothing');
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const chip=(text,kind)=>el('span','care-chip '+(kind||''),text);
 async function loadCare(){vehicle=await read('carcare');const context=vehicle?._context;if(!vehicle||!samePanel(context))return null;let names=null;try{names=await api('carState',context);}catch{}renderCare(context,names);state();return null;}
 function careEdit(context,kind,extra,label){return act(async()=>{if(!$('vehicleExtrasAccept').checked)throw Error('Tick the backup box first');const r=await api('portSet',{...checkedPanel(context),kind,...extra,acknowledged:true});setTimeout(()=>$('loadVehicleExtras').click(),0);return r;},label);}
 function renderCare(context,names){
  const sum=$('carCareSummary');sum.hidden=false;sum.replaceChildren();
  const road=vehicle.vehicles.filter(v=>v.road),reg=road.length-vehicle.unregistered,apps=vehicle.phoneApps;
  const tile=(title,value,good,detail)=>{const t=el('div','care-tile '+(good?'good':'warn'));t.append(el('small','',title),el('strong','',value),el('span','muted',detail));return t;};
  sum.append(tile('Registered as yours',reg+' of '+road.length,!vehicle.unregistered&&!vehicle.trackers,vehicle.trackers?vehicle.trackers+' with a tracker (mod shops refuse them).':vehicle.unregistered?'Unregistered cars count as stolen.':'Every road vehicle is registered.'),
   tile('Phone delivery order',vehicle.orderOk?'OK':'Needs repair',vehicle.orderOk,vehicle.orderOk?'Rows are in the order the game reads.':'Added cars may not arrive when called.'),
   tile('Phone apps',apps?.complete?'Unlocked':'Locked',!!apps?.complete,apps?.complete?'Scooter Bros and the other apps are on.':'Adds Scooter Bros, even in Chapter 1.'));
  const actions=$('carCareActions');actions.replaceChildren();
  const big=(text,kind,enabled,done)=>{const b=el('button','',text);panelEdit(b,context);b.dataset.careOff=String(!enabled);b.onclick=()=>careEdit(context,kind,{},done);actions.append(b);};
  const needs=!!vehicle.unregistered||!vehicle.orderOk||!!vehicle.trackers;big(needs?'Fix all cars':'All cars fixed','register',needs,'Cars registered, advanced trackers removed and row order checked. Undo is available.');
  big(apps?.complete?'Phone apps unlocked':'Unlock phone apps','apps',!!apps&&!apps.complete,'Phone apps unlocked. Undo is available.');
  const body=$('vehicleExtrasBody');body.replaceChildren();
  const filter=el('input','care-filter');filter.placeholder='Search your vehicles';filter.setAttribute('aria-label','Search your vehicles');body.append(filter);
  const list=el('div','care-rows');body.append(list);
  for(const car of vehicle.vehicles){
   const name=car.name||names?.owned?.find(x=>x.row===car.row)?.name||'Vehicle '+(car.row+1);
   const row=el('div','care-row');row.dataset.name=name.toLowerCase();
   const head=el('div','care-name');head.append(el('strong','',name));
   const chips=el('div','care-chips');
   if(car.road)chips.append(car.registered?chip('Registered','good'):chip('Not registered','warn'));if(car.advancedTracker)chips.append(chip('Tracker','warn'));
   for(const [k,u] of Object.entries(car.upgrades))if(u.installed)chips.append(chip(u.label+(u.experimental?' · Experimental':''),'good'));
   if(!car.hasRecord)chips.append(chip('No customisation record','muted'));
   head.append(chips);row.append(head);
   const buttons=el('div','care-buttons');
   for(const [k,u] of Object.entries(car.upgrades))if(u.canAdd){const b=el('button','secondary','+ '+u.label+(u.experimental?' · Experimental':''));panelEdit(b,context);b.onclick=()=>careEdit(context,'upgrade',{row:car.row,modelId:car.modelId,upgrade:k},u.label+' fitted to '+name+'. Undo is available.');buttons.append(b);}
   row.append(buttons);list.append(row);
  }
  filter.oninput=()=>{const q=filter.value.trim().toLowerCase();for(const r of list.children)r.hidden=!!q&&!r.dataset.name.includes(q);};
 }
 $('loadVehicleExtras').onclick=()=>act(loadCare,'Cars checked. Nothing changed.');
 $('vehicleExtrasAccept').onchange=state;
 $('loadToolFlags').onclick=()=>act(async()=>{tools=await read('tools');$('toolFlagsBody').replaceChildren();for(const tool of tools?.tools||[]){const row=document.createElement('div');row.className='owned-row';row.textContent=(tool.block==='6df5d2cf'?'Lucia':'Jason')+' · '+tool.tool.replace(/^tool_/,'').replaceAll('_',' ')+' · flag '+tool.value;$('toolFlagsBody').append(row);}state();return null;},'Tool flags read. Nothing changed.');
 $('toolFlagsAccept').onchange=state;$('grantToolFlags').onclick=()=>act(async()=>{if(!$('toolFlagsAccept').checked||!tools)throw Error('Review and acknowledge the tool experiment first');return api('portSet',{...checkedPanel(tools._context),kind:'tools',acknowledged:true});},'Experimental flags saved. Working tools still need in-game verification.');
 const previousRender=render;render=function(){previousRender();for(const [data,clear,body] of [[wardrobe,()=>{wardrobe=null;library=null;$('clothingAccept').checked=false;$('clothingRepair').checked=false;},'clothingSummary'],[vehicle,()=>{vehicle=null;$('vehicleExtrasAccept').checked=false;},'vehicleExtrasBody'],[tools,()=>{tools=null;$('toolFlagsAccept').checked=false;},'toolFlagsBody']])if(data&&!samePanel(data._context)){clear();$(body).replaceChildren();}donors();state();};
 const previousState=buttonState;buttonState=function(){previousState();state();};donors();state();
})();

