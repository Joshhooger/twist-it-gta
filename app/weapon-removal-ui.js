'use strict';
(()=>{
 let data=null,context=null;
 $('addGunsChapter1').onclick=()=>act(()=>api('guns',{id:activeId,member,revision:active().revision,chapter1:true}),'Weapons added with Chapter 1 exclusions.');
 const chosen=()=>data?.characters.find(c=>c.key===$('removeWeaponCharacter').value)?.weapons.find(w=>w.spec===$('removeWeaponChoice').value);
 const valid=()=>data&&samePanel(context);
 function state(){
  $('addGunsChapter1').disabled=$('addGuns').disabled;
  const s=active(),ready=!!slot()&&!slot()?.error&&s?.format==='decoded'&&!s.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));
  $('loadWeaponRemoval').disabled=busy||!ready;
  for(const id of ['removeWeaponCharacter','removeWeaponFilter','removeWeaponChoice','gearUpWeapon','removeWeaponAccept'])$(id).disabled=busy||!valid();
  $('removeWeaponApply').disabled=busy||!valid()||!chosen()?.removable||!$('removeWeaponAccept').checked;
 }
 function review(){
  $('removeWeaponAccept').checked=false;const w=chosen();
  $('removeWeaponReview').textContent=w?`${$('removeWeaponCharacter').selectedOptions[0].textContent}: remove ${w.copies} copy/copies of ${w.name} and ${w.attachments} attached items. ${w.reason||'Experimental removal. Other weapons stay; Undo is available.'}`:'Choose a weapon from this character’s inventory.';state();
 }
 function weapons(){const list=data?.characters.find(c=>c.key===$('removeWeaponCharacter').value)?.weapons||[],filter=$('removeWeaponFilter').value;$('removeWeaponChoice').replaceChildren();for(const w of list.filter(w=>filter==='all'||w.group===filter)){option($('removeWeaponChoice'),w.spec,w.name+(w.removable?'':' — protected / unavailable'));$('removeWeaponChoice').lastElementChild.disabled=!w.removable;}const first=[...$('removeWeaponChoice').options].find(o=>!o.disabled);$('removeWeaponChoice').value=first?.value||'';review();}
 function refresh(){if(context&&!samePanel(context)){data=null;context=null;$('removeWeaponCharacter').replaceChildren();$('removeWeaponChoice').replaceChildren();$('removeWeaponAccept').checked=false;$('removeWeaponReview').textContent='The file or slot changed. Show owned weapons again.';}state();}
 $('loadWeaponRemoval').onclick=()=>act(async()=>{const c=panelContext(),result=await api('weaponsRemoveRead',c);if(!samePanel(c))return null;data=result;context=c;$('removeWeaponCharacter').replaceChildren();for(const row of data.characters)option($('removeWeaponCharacter'),row.key,row.name);$('removeWeaponCharacter').value=data.characters.some(c=>c.key==='jason')?'jason':data.characters[0]?.key||'';weapons();},'Owned weapons loaded. Nothing removed.');
 $('removeWeaponCharacter').onchange=$('removeWeaponFilter').onchange=weapons;$('removeWeaponChoice').onchange=review;$('removeWeaponAccept').onchange=state;
 $('gearUpWeapon').onclick=()=>{const jason=data?.characters.find(c=>c.key==='jason'),rifle=jason?.weapons.find(w=>w.gearUpSuggested&&w.removable);if(!rifle){status('Jason does not have a safely removable Mediator in this slot.',true);return;}$('removeWeaponCharacter').value='jason';$('removeWeaponFilter').value='longarm';weapons();$('removeWeaponChoice').value=rifle.spec;review();};
 $('removeWeaponApply').onclick=()=>act(async()=>{if(!valid()||!chosen()?.removable)throw Error('Show owned weapons again before removing');return api('weaponsRemove',{...context,character:$('removeWeaponCharacter').value,spec:chosen().spec,accepted:$('removeWeaponAccept').checked});},'Selected weapon removed. Undo is available.');
 const oldRender=render;render=function(){oldRender();refresh();};const oldState=buttonState;buttonState=function(){oldState();state();};refresh();
})();
