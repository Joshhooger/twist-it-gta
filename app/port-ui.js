'use strict';
(()=>{
 let wardrobe=null,library=null,vehicle=null,tools=null;
 const careSelections=new Map();let careDock=null;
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
  const ready=!waiting&&wardrobe&&samePanel(wardrobe._context)&&libraryCurrent()&&true;
  $('copyOutfit').disabled=!ready||!$('clothingTarget').value||!$('clothingSource').value;$('addClothing').disabled=!ready;
  $('grantToolFlags').disabled=waiting||!tools||!samePanel(tools._context)||!true;
  for(const button of [...$('vehicleExtrasBody').querySelectorAll('button'),...$('carCareActions').querySelectorAll('button')])button.disabled=waiting||!vehicle||!samePanel(vehicle._context)||button.dataset.careOff==='true';
  if(careDock){const locked=waiting||!vehicle||!samePanel(vehicle._context);$('careSelectAll').disabled=locked;$('careClearSelection').disabled=locked||!careSelections.size;$('careReviewSelected').disabled=locked||!careSelections.size;$('careApplySelected').disabled=locked||!careSelections.size||!true;}
 }
 async function read(kind){const context=panelContext();if(!context.id||!context.member)throw Error('Choose a decoded save slot');const data=await api('portRead',{...context,kind});return samePanel(context)?{...data,_context:context}:null;}
 $('loadClothing').onclick=()=>act(async()=>{wardrobe=await read('clothing');if(wardrobe){filled($('clothingCharacter'),wardrobe.characters.map(c=>[c.key,c.name]));$('clothingSummary').textContent='10 saved outfit slots per character. Outfit groups are replaced whole; owned clothing is merged separately.';choices();}return null;},'Outfits read. Nothing changed.');
 $('loadClothingLibrary').onclick=()=>act(async()=>{const donor=sessions.get($('clothingDonor').value),selected=$('clothingDonorSlot').value;if(!donor||!selected)throw Error('Choose a decoded donor slot');const context={id:donor.id,member:selected,revision:donor.revision};const data=await api('portRead',{...context,kind:'clothing'});if(sessions.get(donor.id)?.revision!==context.revision)throw Error('Donor changed; try again');library={...data,_context:context};choices();return null;},'Donor outfit library loaded. Nothing changed.');
 $('clothingCharacter').onchange=choices;$('clothingTarget').onchange=review;$('clothingSource').onchange=review;$('clothingAccept').onchange=state;
 $('clothingDonor').onchange=()=>{library=null;donorSlots();review();};$('clothingDonorSlot').onchange=()=>{library=null;review();};
 function copy(kind){return act(async()=>{if(!true||!libraryCurrent()||!wardrobe)throw Error('Load and review the clothing change first');const target=checkedPanel(wardrobe._context);return api('portSet',{...target,kind,donorId:library._context.id,donorMember:library._context.member,donorRevision:library._context.revision,character:$('clothingCharacter').value,targetGroup:$('clothingTarget').value,donorGroup:$('clothingSource').value,repair:$('clothingRepair').checked,acknowledged:true});},kind==='outfit'?'Outfit copied. Other outfit slots retained.':'Clothing merged. Original and undo retained.');}
 $('copyOutfit').onclick=()=>copy('outfit');$('addClothing').onclick=()=>copy('clothing');
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const chip=(text,kind)=>el('span','care-chip '+(kind||''),text);
 async function loadCare(){vehicle=await read('carcare');const context=vehicle?._context;if(!vehicle||!samePanel(context))return null;let names=null;try{names=await api('carState',context);}catch{}renderCare(context,names);state();return null;}
 function updateCareSelection(){
  void 0;if(!careDock)return;
  $('careSelectionCount').textContent=careSelections.size+' changes selected';
  $('careReviewList').replaceChildren(...[...careSelections.values()].map(x=>el('li','',x.label)));state();
 }
 function pickCare(button,key,action,label){
  const normal=button.textContent;
  button.dataset.carePick='true';
  button.setAttribute('aria-pressed','false');
  button.onclick=()=>{if(careSelections.has(key))careSelections.delete(key);else careSelections.set(key,{action,label});const chosen=careSelections.has(key);button.setAttribute('aria-pressed',String(chosen));button.classList.toggle('selected',chosen);button.textContent=chosen?'Selected: '+normal.replace(/^\+ /,''):normal;updateCareSelection();};
 }
 function renderCare(context,names){
  careSelections.clear();void 0;
  const sum=$('carCareSummary');sum.hidden=false;sum.replaceChildren();
  const road=vehicle.vehicles.filter(v=>v.road),reg=road.length-vehicle.unregistered,apps=vehicle.phoneApps;
  const tile=(title,value,good,detail)=>{const t=el('div','care-tile '+(good?'good':'warn'));t.append(el('small','',title),el('strong','',value),el('span','muted',detail));return t;};
  sum.append(tile('Registered as yours',reg+' of '+road.length,!vehicle.unregistered&&!vehicle.trackers,vehicle.trackers?vehicle.trackers+' with a tracker (mod shops refuse them).':vehicle.unregistered?'Unregistered cars count as stolen.':'Every road vehicle is registered.'),
   tile('Phone delivery order',vehicle.orderOk?'OK':'Needs repair',vehicle.orderOk,vehicle.orderOk?'Rows are in the order the game reads.':'Added cars may not arrive when called.'),
   tile('Phone apps',apps?.complete?'Unlocked':'Locked',!!apps?.complete,apps?.complete?'Scooter Bros and the other apps are on.':'Adds Scooter Bros, even in Chapter 1.'));
  const actions=$('carCareActions');actions.replaceChildren();
  const big=(text,kind,enabled,done)=>{const b=el('button','secondary',text);b.dataset.careOff=String(!enabled);if(enabled)pickCare(b,kind,{kind},text);actions.append(b);};
  const needs=!!vehicle.unregistered||!vehicle.orderOk||!!vehicle.trackers;big(needs?'Fix all cars':'All cars fixed','register',needs,'Cars registered, advanced trackers removed and row order checked. Undo is available.');
  big(apps?.complete?'Phone apps unlocked':'Unlock phone apps','apps',!!apps&&!apps.complete,'Phone apps unlocked. Undo is available.');
  const body=$('vehicleExtrasBody');body.replaceChildren();
  body.append(el('p','muted','Bulletproof package: tested in game on selected cars. Includes bulletproof windows, bulletproof tyres and vehicle body armour. Changing window tint in a mod shop may remove protection. Undo is available.'));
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
   for(const [k,u] of Object.entries(car.upgrades))if(u.canAdd){const label=u.label+(u.experimental?' · Experimental':'');const b=el('button','secondary','+ '+label);pickCare(b,car.row+':'+k,{kind:'upgrade',row:car.row,modelId:car.modelId,upgrade:k},label+' — '+name);buttons.append(b);}
   row.append(buttons);list.append(row);
  }
  filter.oninput=()=>{const q=filter.value.trim().toLowerCase();for(const r of list.children)r.hidden=!!q&&!r.dataset.name.includes(q);};
  if(!careDock){
   careDock=el('div','care-selection-dock');careDock.style.cssText='position:sticky;top:12px;z-index:5;background:var(--panel,#21152f);border:1px solid #624477;border-radius:12px;padding:14px;margin-top:12px';
   const count=el('strong','','0 changes selected');count.id='careSelectionCount';
   const review=el('button','secondary','Review selected');review.id='careReviewSelected';
   const all=el('button','secondary','Select all available');all.id='careSelectAll';
   const clear=el('button','secondary','Clear selection');clear.id='careClearSelection';
   const panel=el('div','');panel.id='careReviewPanel';panel.hidden=true;
   const choices=el('ul','');choices.id='careReviewList';choices.style.cssText='max-height:180px;overflow:auto';
   const backup=$('vehicleExtrasAccept').closest('label');backup.lastChild.textContent=' I have a backup and have reviewed the selected changes.';
   const apply=el('button','','Add / fix selected');apply.id='careApplySelected';
   panel.append(choices,backup,apply);careDock.append(count,document.createTextNode(' '),all,clear,review,panel);body.before(careDock);
  }
  $('careReviewPanel').hidden=true;
  const picks=()=>[...$('vehicleExtrasBody').querySelectorAll('button[data-care-pick]'),...$('carCareActions').querySelectorAll('button[data-care-pick]')];
  $('careSelectAll').onclick=()=>{for(const b of picks())if(!b.disabled&&b.getAttribute('aria-pressed')!=='true')b.click();};
  $('careClearSelection').onclick=()=>{for(const b of picks())if(b.getAttribute('aria-pressed')==='true')b.click();};
  $('careReviewSelected').onclick=()=>{$('careReviewPanel').hidden=false;$('careReviewPanel').scrollIntoView({behavior:'smooth',block:'nearest'});$('vehicleExtrasAccept').focus({preventScroll:true});};
  $('careApplySelected').onclick=()=>act(async()=>{
   if(!true||!careSelections.size)throw Error('Review the changes and tick the backup box first');
   const result=await api('portSet',{...checkedPanel(context),kind:'carebatch',actions:[...careSelections.values()].map(x=>x.action),acknowledged:true});
   setTimeout(()=>$('loadVehicleExtras').click(),0);return result;
  },'Selected changes applied together. Undo restores the whole selection.');
  updateCareSelection();
 }
 $('loadVehicleExtras').onclick=()=>act(loadCare,'Cars checked. Nothing changed.');
 $('vehicleExtrasAccept').onchange=state;
 $('loadToolFlags').onclick=()=>act(async()=>{tools=await read('tools');$('toolFlagsBody').replaceChildren();for(const tool of tools?.tools||[]){const row=document.createElement('div');row.className='owned-row';row.textContent=(tool.block==='6df5d2cf'?'Lucia':'Jason')+' · '+tool.tool.replace(/^tool_/,'').replaceAll('_',' ')+' · flag '+tool.value;$('toolFlagsBody').append(row);}state();return null;},'Tool flags read. Nothing changed.');
 $('toolFlagsAccept').onchange=state;$('grantToolFlags').onclick=()=>act(async()=>{if(!true||!tools)throw Error('Review and acknowledge the tool experiment first');return api('portSet',{...checkedPanel(tools._context),kind:'tools',acknowledged:true});},'Experimental flags saved. Working tools still need in-game verification.');
 const previousRender=render;render=function(){previousRender();for(const [data,clear,body] of [[wardrobe,()=>{wardrobe=null;library=null;void 0;$('clothingRepair').checked=false;},'clothingSummary'],[vehicle,()=>{vehicle=null;careSelections.clear();if(careDock){$('careSelectionCount').textContent='0 changes selected';$('careReviewPanel').hidden=true;}void 0;},'vehicleExtrasBody'],[tools,()=>{tools=null;void 0;},'toolFlagsBody']])if(data&&!samePanel(data._context)){clear();$(body).replaceChildren();}donors();state();};
 const previousState=buttonState;buttonState=function(){previousState();state();};donors();state();
})();

