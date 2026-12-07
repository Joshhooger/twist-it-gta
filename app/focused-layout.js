'use strict';
// Presentation adapters move the original controls; guarded writers remain unchanged.
(()=>{
 function sections(pane,items,initial){
  const nav=document.createElement('div');nav.className='section-switcher';nav.setAttribute('aria-label','Editing sections');pane.querySelector('.pane-heading').after(nav);
  const buttons=new Map();function select(key){for(const item of items){for(const node of item.nodes)node.hidden=item.key!==key;const b=buttons.get(item.key);b.classList.toggle('selected',item.key===key);b.setAttribute('aria-pressed',String(item.key===key));}pane.dataset.section=key;}
  for(const item of items){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=item.label;b.onclick=()=>select(item.key);buttons.set(item.key,b);nav.append(b);}select(initial);return select;
 }
 const player=$('pane-player'),card=id=>$(id).closest('.card');
 const selectPlayer=sections(player,[{key:'skills',label:'Skills & body',nodes:[card('loadLevels'),card('loadBody')]},{key:'vitals',label:'Health & vitals',nodes:[card('fillVitals')]},{key:'profile',label:'Relationship & profile',nodes:[card('maxRelationship'),card('lowCriminal'),card('setIrredeemable')]},{key:'tools',label:'Tools',nodes:[card('loadToolFlags')]},{key:'cheats',label:'Cheats',nodes:[card('cheatCheck')]}],'skills');
 card('loadLevels').classList.add('focused-skills');card('loadBody').classList.add('focused-skills');
 const cars=$('pane-cars'),catalog=card('addCars'),owned=card('garageApply'),donor=$('learnCars').closest('.donor-line'),experiments=card('loadVehicleExtras');
 const selectVehicles=sections(cars,[{key:'owned',label:'Your vehicles',nodes:[owned]},{key:'catalog',label:'Add vehicles',nodes:[catalog,donor]},{key:'experiments',label:'Fixes & upgrades',nodes:[experiments]}],'owned');
 owned.open=true;owned.querySelector('summary').textContent='Your garage';
 const workspace=document.createElement('div');workspace.className='vehicle-workspace';const rail=document.createElement('div');rail.className='vehicle-rail';const inspector=document.createElement('div');inspector.id='vehicleInspector';inspector.className='vehicle-inspector';$('ownedCars').before(workspace);rail.append($('ownedCars'));workspace.append(rail,inspector);
 let selected=null,selectedContext='';
 function inspectVehicles(){
  const stamp=activeId+':'+active()?.revision+':'+member;if(stamp!==selectedContext){selectedContext=stamp;selected=null;}
  const rows=[...$('ownedCars').children].filter(r=>r.classList.contains('owned-row'));
  const chosen=carInfo?.owned?.find(c=>c.carId===selected)||carInfo?.owned?.[0];selected=chosen?.carId;
  for(let i=0;i<rows.length;i++){const row=rows[i],car=carInfo?.owned?.[i];row.classList.toggle('selected',car?.carId===selected);const text=row.querySelector('span');if(text){text.tabIndex=0;text.setAttribute('role','button');text.setAttribute('aria-label','View '+car?.name);const pick=()=>{selected=car.carId;inspectVehicles();};text.onclick=pick;text.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();}};}}
  inspector.replaceChildren();if(!chosen){inspector.textContent='No owned vehicles in this slot. Choose Add vehicles to browse the catalogue.';return;}
  inspector.append(vehiclePicture(chosen));const h=document.createElement('h3');h.textContent=chosen.name;const p=document.createElement('p');p.textContent=[chosen.make,chosen.category,chosen.plate?.trim()?'Plate · '+chosen.plate.trim():null].filter(Boolean).join(' · ');const note=document.createElement('p');note.className='muted';note.textContent='Model reference picture. Use Mods on the selected vehicle to inspect its saved customisation.';inspector.append(h,p,note);
 }
 const oldCars=renderCars;renderCars=function(){oldCars();inspectVehicles();};
 const clothes=$('pane-clothing'),outfit=card('copyOutfit'),merge=card('addClothing'),clothingWorkspace=document.createElement('div'),outfitRail=document.createElement('div');clothingWorkspace.className='clothing-workspace';outfitRail.className='card outfit-rail';outfitRail.innerHTML='<h3>Your outfits</h3><p class="muted">Choose the character and slot to replace.</p><div id="outfitChoices" class="outfit-choices"></div>';outfit.before(clothingWorkspace);clothingWorkspace.append(outfitRail,outfit);outfitRail.querySelector('h3').after($('clothingCharacter').closest('.row'));outfit.classList.add('outfit-detail');const heading=document.createElement('h3');heading.id='outfitSelectionHeading';outfit.prepend(heading);
 const experimental=document.createElement('details');experimental.className='clothing-experiment';experimental.innerHTML='<summary>Add missing clothing · experimental</summary>';merge.before(experimental);experimental.append(merge);
 let outfitStamp='';function outfitChoices(){const select=$('clothingTarget'),stamp=$('clothingCharacter').value+'|'+[...select.options].map(o=>o.value+o.textContent).join('|')+'|'+select.value;if(stamp===outfitStamp)return;outfitStamp=stamp;$('outfitChoices').replaceChildren();for(const option of select.options){const b=document.createElement('button');b.type='button';b.className='secondary outfit-choice'+(option.value===select.value?' selected':'');b.textContent=option.textContent;b.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change'));outfitChoices();};$('outfitChoices').append(b);}$('outfitSelectionHeading').textContent=select.selectedOptions[0]?.textContent||'Choose an outfit slot';}
 new MutationObserver(outfitChoices).observe($('clothingTarget'),{childList:true});$('clothingTarget').addEventListener('change',outfitChoices);$('clothingCharacter').addEventListener('change',outfitChoices);
 const oldShow=showTab;showTab=function(name){oldShow(name);if(name==='player')selectPlayer('skills');if(name==='cars'&&carInfo)inspectVehicles();if(name==='clothing')outfitChoices();};
 const oldRender=render;render=function(){oldRender();if(!carInfo)inspector.replaceChildren();outfitChoices();};
 // Existing overview and normal navigation use the same original controls.
 window.twistFocusedSections={player:selectPlayer,vehicles:selectVehicles};outfitChoices();
})();
