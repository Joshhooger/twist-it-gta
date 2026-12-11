'use strict';
(()=>{
 const anchor=$('loadLevels').closest('.card'),card=document.createElement('section');
 card.className='card';card.innerHTML='<h3>Max all player stats</h3><p>Both characters: maximum strength, cardio and focus, Shredded body shape, full health, armour and bars, relationship 100, Professional criminal-profile score and full supported pocket items. Does not reverse Irredeemable. Gyms, events and cheats are separate.</p><label hidden class="online-consent"><input id="maxPlayerAccept" type="checkbox"> I have a backup and want these changes.</label><button id="maxPlayerApply" disabled>Max all</button>';
 $('pane-player').querySelector('.section-switcher').after(card);const visible=()=>{card.hidden=anchor.hidden;};new MutationObserver(visible).observe(anchor,{attributes:true,attributeFilter:['hidden']});visible();
 const vitals=$('fillVitals');vitals.textContent='Fill health & armour';vitals.closest('.card').querySelector('p').textContent='Fill saved health and armour, and set relationship to 100. Use Max all above to include skills, body shape, bars, criminal profile and pocket items.';
 const state=()=>{$('maxPlayerApply').disabled=$('fillVitals').disabled||busy||!activeId||!slot()||!!slot()?.error||active()?.format!=='decoded'||!true;};
 let stamp='';const refresh=()=>{const next=activeId+':'+member+':'+active()?.revision;if(stamp!==next){stamp=next;void 0;}state();};
 $('maxPlayerAccept').onchange=state;
 $('maxPlayerApply').onclick=()=>act(async()=>{if(!true)throw Error('Review Max all and tick the backup box first');return api('portSet',{...checkedPanel(panelContext()),kind:'playermax',acknowledged:true});},'Player stats maxed. Undo restores the whole change.');
 const oldState=buttonState;buttonState=function(){oldState();refresh();};const oldRender=render;render=function(){oldRender();refresh();};refresh();
})();
(()=>{
 const card=document.createElement('section');card.className='card';
 card.innerHTML='<h3>Delete a save slot</h3><p>Remove a manual slot from this edited package. Other slots and player settings stay unchanged. Keep at least one manual slot. Undo is available.</p><label>Save slot<select id="deleteSlotChoice"></select></label><button id="reviewDeleteSlot" class="secondary" disabled>Review slot deletion</button>';
 $('pane-slots').append(card);
 const dialog=document.createElement('dialog');dialog.innerHTML='<h3>Delete this save slot?</h3><p id="deleteSlotDescription"></p><p>The original file is retained. Undo restores this slot. Sending a package without this slot does not necessarily erase an existing copy on your console.</p><button id="cancelDeleteSlot" class="secondary">Cancel</button><button id="confirmDeleteSlot">Delete slot</button>';document.body.append(dialog);
 let context=null;
 function refresh(){const select=$('deleteSlotChoice'),rows=active()?.summary.saves.filter(x=>x.slot!==null)||[];select.replaceChildren();for(const row of rows)select.append(new Option(slotLabel(row),row.member));select.value=member;const locked=busy||!activeId||active()?.format!=='decoded'||rows.length<2||!rows.some(x=>x.member===member);select.disabled=busy||active()?.format!=='decoded';$('reviewDeleteSlot').disabled=locked;}
 $('deleteSlotChoice').onchange=()=>{$('slot').value=$('deleteSlotChoice').value;$('slot').dispatchEvent(new Event('change'));};
 $('reviewDeleteSlot').onclick=()=>{context=panelContext();$('deleteSlotDescription').textContent=active().name+' — '+slotLabel(slot());dialog.showModal();};
 $('cancelDeleteSlot').onclick=()=>dialog.close();
 $('confirmDeleteSlot').onclick=()=>act(async()=>{const ctx=checkedPanel(context);dialog.close();return api('portSet',{...ctx,kind:'deleteslot',acknowledged:true});},'Save slot removed from this package. Undo is available.');
 const oldState=buttonState;buttonState=function(){oldState();refresh();};const oldRender=render;render=function(){oldRender();refresh();};refresh();
})();
