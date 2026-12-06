'use strict';
// Progress > Complete activities for real: per-item rows, not only counters (completion_lines.py).
(()=>{
 const pane=document.getElementById('pane-progress');if(!pane)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const card=el('section','card car-care completion-card');
 card.innerHTML='<div class="pane-heading"><div><h3>Complete supported activities</h3><p>Choose from the activity groups listed below. This does not finish every side mission or story mission, and does not guarantee overall 100% completion. Existing progress is never lowered.</p></div><button id="loadCompletion" class="secondary">Check activities</button></div>'+
  '<div id="completionList" class="care-list"></div>'+
  '<label class="online-consent"><input id="completionAccept" type="checkbox"> I have a backup. Underglow (Hit \'n\' Run VC) and these rows follow game-written saves but still need an in-game check.</label>'+
  '<div class="care-actions"><button id="completionApply" disabled>Complete selected</button><button id="completionAll" class="secondary" disabled>Select all not done</button></div>';
 pane.append(card);
 let data=null, scope=null;
 const chosen=()=>[...card.querySelectorAll('input[data-line]:checked')].map(i=>i.dataset.line);
 function state(){const next=JSON.stringify([activeId,member]);if(scope!==next){scope=next;data=null;$('completionAccept').checked=false;} const ok=!busy&&!!data&&samePanel(data._context)&&$('completionAccept').checked;$('completionApply').disabled=!ok||!chosen().length;$('completionAll').disabled=!data||!samePanel(data._context);}
 function draw(){
  const list=$('completionList');list.replaceChildren();
  const rows=el('div','care-rows');
  for(const l of data.lines){
   const row=el('label','care-row completion-row');
   const left=el('div','care-name');const title=el('div','completion-title');
   const box=document.createElement('input');box.type='checkbox';box.dataset.line=l.key;box.disabled=l.done;box.onchange=state;
   title.append(box,el('strong','',l.label));left.append(title);
   const chips=el('div','care-chips');
   chips.append(el('span','care-chip '+(l.done?'good':'warn'),l.done?'Complete':'Not complete'));
   if(l.of)chips.append(el('span','care-chip muted',(l.count??0)+' / '+l.of));
   left.append(chips);row.append(left);rows.append(row);
  }
  list.append(el('p','muted','Overall 100% figure now: '+Number(data.overall||0).toFixed(2)+'%'),rows);state();
 }
 $('loadCompletion').onclick=()=>act(async()=>{const c=panelContext();if(!c.id||!c.member)throw Error('Choose a decoded save slot');const d=await api('portRead',{...c,kind:'completion'});if(!samePanel(c))return null;data={...d,_context:c};draw();return null;},'Activities checked. Nothing changed.');
 $('completionAll').onclick=()=>{for(const b of card.querySelectorAll('input[data-line]'))if(!b.disabled)b.checked=true;state();};
 $('completionAccept').onchange=state;
 $('completionApply').onclick=()=>act(async()=>{if(!data||!$('completionAccept').checked)throw Error('Check activities and tick the backup box first');const lines=chosen();if(!lines.length)throw Error('Choose at least one activity');const r=await api('portSet',{...checkedPanel(data._context),kind:'complete',lines,acknowledged:true});setTimeout(()=>$('loadCompletion').click(),0);return r;},'Activities completed. The checklist and overall figure were recalculated. Undo is available.');
 const oldButtons=buttonState;buttonState=function(){oldButtons();state();};
 const oldRender=render;render=function(){oldRender();state();};
 state();
})();
// Progress > Compendium: discover every animal, vehicle and weapon (compendium.py).
(()=>{
 const pane=document.getElementById('pane-progress');if(!pane)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const card=el('section','card car-care compendium-card');
 card.innerHTML='<div class="pane-heading"><div><h3>Compendium</h3><p>Mark every animal, vehicle and weapon as discovered. Fills the ANIMALS, BASE MODEL VEHICLES and STANDARD ISSUE WEAPONS lines.</p></div><button id="loadCompendium" class="secondary">Check compendium</button></div><div id="compendiumTiles" class="care-summary" hidden></div><label class="online-consent"><input id="compendiumAccept" type="checkbox"> I have a backup.</label><div id="compendiumActions" class="care-actions"></div>';
 pane.append(card);let data=null, scope=null;
 function draw(){
  const tiles=$('compendiumTiles');tiles.hidden=false;tiles.replaceChildren();const actions=$('compendiumActions');actions.replaceChildren();
  for(const t of data.types){const tile=el('div','care-tile '+(t.missing?'warn':'good'));tile.append(el('small','',t.label),el('strong','',t.discovered+' of '+t.known),el('span','muted',t.missing?t.missing+' not discovered yet':'All discovered'));tiles.append(tile);}
  const missing=data.types.filter(t=>t.missing);
  const b=el('button','',missing.length?'Discover everything':'Compendium complete');b.dataset.careOff=String(!missing.length);
  b.onclick=()=>act(async()=>{if(!$('compendiumAccept').checked)throw Error('Tick the backup box first');const r=await api('portSet',{...checkedPanel(data._context),kind:'compendium',acknowledged:true});setTimeout(()=>$('loadCompendium').click(),0);return r;},'Compendium filled and the checklist recalculated. Undo is available.');
  actions.append(b);state();
 }
 function state(){const next=JSON.stringify([activeId,member]);if(scope!==next){scope=next;data=null;$('compendiumAccept').checked=false;} for(const b of $('compendiumActions').querySelectorAll('button'))b.disabled=busy||!data||!samePanel(data._context)||!$('compendiumAccept').checked||b.dataset.careOff==='true';}
 $('compendiumAccept').onchange=state;
 $('loadCompendium').onclick=()=>act(async()=>{const c=panelContext();if(!c.id||!c.member)throw Error('Choose a decoded save slot');const d=await api('portRead',{...c,kind:'compendium'});if(!samePanel(c))return null;data={...d,_context:c};draw();return null;},'Compendium checked. Nothing changed.');
 const oldButtons=buttonState;buttonState=function(){oldButtons();state();};
 const oldRender=render;render=function(){oldRender();state();};
 state();
})();
// Player > Health & vitals: bar lengths, consumables, gym memberships (character_extras.py).
(()=>{
 const anchor=document.getElementById('fillVitals')?.closest('.card');if(!anchor)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const card=el('section','card car-care extras-card');
 card.innerHTML='<div class="pane-heading"><div><h3>Bars, pocket items, gyms & missed events</h3><p>Longest health, stamina, melee and focus bars; carry the most of each consumable; own every gym membership; re-open the 1010 x Grotti collab after Chapter 3.</p></div><button id="loadCharExtras" class="secondary">Check</button></div><div id="charExtrasTiles" class="care-summary" hidden></div><label class="online-consent"><input id="charExtrasAccept" type="checkbox"> I have a backup. Gym memberships other than Ajax and Bayside have not been loaded on a console yet.</label><div id="charExtrasActions" class="care-actions"></div>';
 anchor.after(card);new MutationObserver(()=>{card.hidden=anchor.hidden;}).observe(anchor,{attributes:true,attributeFilter:['hidden']});card.hidden=anchor.hidden;
 let data=null, scope=null;
 const scopeKey=()=>JSON.stringify([activeId,member]);
 function state(){
  const next=scopeKey();
  if(next!==scope){scope=next;data=null;$('charExtrasAccept').checked=false;}
  if(data&&!samePanel(data._context))data=null;
  $('loadCharExtras').disabled=busy||!activeId||!member;
  for(const b of $('charExtrasActions').querySelectorAll('button'))b.disabled=busy||!data||!samePanel(data._context)||!$('charExtrasAccept').checked||b.dataset.careOff==='true';}
 function draw(){
  const tiles=$('charExtrasTiles');tiles.hidden=false;tiles.replaceChildren();const actions=$('charExtrasActions');actions.replaceChildren();
  const bars=data.bars||[],full=bars.length&&bars.every(b=>b.lowest!==null&&b.lowest>=b.max);
  const cons=data.consumables||[],consFull=cons.every(c=>c.have>=c.most);const gyms=data.gyms||[],owned=gyms.filter(g=>g.owned).length;
  const tile=(t,v,good,d)=>{const x=el('div','care-tile '+(good?'good':'warn'));x.append(el('small','',t),el('strong','',v),el('span','muted',d));tiles.append(x);};
  tile('Bar lengths',full?'Full':'Not full',full,bars.map(b=>b.label+' '+b.lowest).join(' · '));
  tile('Pocket items',consFull?'Full':'Room for more',consFull,cons.filter(c=>c.have<c.most).map(c=>c.who+' '+c.label+' '+c.have+'/'+c.most).slice(0,4).join(' · ')||'Adrenaline 3, Zombix 5, Cigarettes 40, Cigar 3');
  tile('Gym memberships',owned+' of '+gyms.length,owned===gyms.length,gyms.filter(g=>!g.owned).map(g=>g.label).join(', ')||'Every gym');
  const btn=(text,kind,off,done)=>{const b=el('button',actions.children.length?'secondary':'',text);b.dataset.careOff=String(off);b.onclick=()=>act(async()=>{if(!$('charExtrasAccept').checked)throw Error('Tick the backup box first');const r=await api('portSet',{...checkedPanel(data._context),kind,acknowledged:true});setTimeout(()=>$('loadCharExtras').click(),0);return r;},done);actions.append(b);};
  const barsAvailable=!data.barsProblem&&bars.length&&bars.every(b=>b.lowest!==null);
  const pendingEvents=(data.events||[]).some(e=>e.available&&!e.reopened);
  btn('Apply all available','extrasall',(!barsAvailable||!!full)&&consFull&&owned===gyms.length&&!pendingEvents,'Available quick actions applied. Undo restores them together.');
  btn('Fill bars','bars',!barsAvailable||!!full,'Bars filled for both characters. Undo is available.');
  btn('Fill pocket items','consumables',consFull,'Pocket items filled. Undo is available.');
  btn('Add all gym memberships','gyms',owned===gyms.length,'Gym memberships added. Undo is available.');
  const ev=(data.events||[]).filter(e=>e.available);
  if(ev.length){const open=ev.every(e=>e.reopened);tile('Missed events',open?'Re-opened':'Closed',open,ev.map(e=>e.label).join(', '));btn(open?'Missed events re-opened':'Re-open missed events','events',open,'Missed events re-opened. Undo is available.');}
  state();
 }
 $('charExtrasAccept').onchange=state;
 $('loadCharExtras').onclick=()=>act(async()=>{const c=panelContext();if(!c.id||!c.member)throw Error('Choose a decoded save slot');const d=await api('portRead',{...c,kind:'charextras'});if(!samePanel(c))return null;data={...d,_context:c};draw();return null;},'Checked. Nothing changed.');
 const previousButtons=buttonState;buttonState=function(){previousButtons();state();};
 const previousRender=render;render=function(){previousRender();state();};
 state();
})();
// Clothing: unlock every supported garment for one character (clothing_catalog.add_all).
(()=>{
 const pane=document.getElementById('pane-clothing');if(!pane)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const card=el('section','card car-care');
 card.innerHTML='<div class="pane-heading"><div><h3>Unlock all clothing</h3><p>Adds every garment the catalogue can add for the chosen character. Outfits and what you already own stay as they are.</p></div></div><div class="row"><label>Character<select id="unlockClothingWho"><option value="lucia">Lucia</option><option value="jason">Jason</option></select></label></div><label class="online-consent"><input id="unlockClothingAccept" type="checkbox"> I have a backup. This adds about a thousand wardrobe rows; not yet loaded on a console.</label><div class="care-actions"><button id="unlockClothingApply" disabled>Unlock all clothing</button></div>';
 pane.append(card);
 const state=()=>{$('unlockClothingApply').disabled=busy||!activeId||!member||!$('unlockClothingAccept').checked;};
 $('unlockClothingAccept').onchange=state;
 $('unlockClothingApply').onclick=()=>act(async()=>{if(!$('unlockClothingAccept').checked)throw Error('Tick the backup box first');const c=panelContext();if(!c.id||!c.member)throw Error('Choose a decoded save slot');return api('portSet',{...c,kind:'allclothing',character:$('unlockClothingWho').value,acknowledged:true});},'Clothing unlocked. Undo is available.');
 const old=buttonState;buttonState=function(){old();state();};
 const oldRender=render;render=function(){oldRender();state();};
})();
// Weapons: every finish and spare part for owned guns (gun_finishes.py).
(()=>{
 const pane=document.getElementById('pane-weapons');if(!pane)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const card=el('section','card car-care');
 card.innerHTML='<div class="pane-heading"><div><h3>Every finish & part</h3><p>Gives each gun you own every finish (camo/kit) and spare part seen in game saves. What is fitted and in use stays as it is.</p></div><button id="loadGunFinishes" class="secondary">Check guns</button></div><div id="gunFinishTiles" class="care-summary" hidden></div><label class="online-consent"><input id="gunFinishAccept" type="checkbox"> I have a backup. Spare parts add a few thousand rows; not yet loaded on a console.</label><div id="gunFinishActions" class="care-actions"></div>';
 pane.append(card);let data=null, scope=null;
 function state(){const next=JSON.stringify([activeId,member]);if(scope!==next){scope=next;data=null;$('gunFinishAccept').checked=false;} for(const b of $('gunFinishActions').querySelectorAll('button'))b.disabled=busy||!data||!samePanel(data._context)||!$('gunFinishAccept').checked||b.dataset.careOff==='true';}
 function draw(){
  const tiles=$('gunFinishTiles');tiles.hidden=false;tiles.replaceChildren();const actions=$('gunFinishActions');actions.replaceChildren();
  let fin=0,parts=0;for(const c of data.characters){fin+=c.finishes||0;parts+=c.parts||0;const t=el('div','care-tile '+((c.finishes||c.parts)?'warn':'good'));t.append(el('small','',c.who),el('strong','',c.problem?'Check slot':(c.finishes||0)+' finishes to add'),el('span','muted',c.problem||((c.parts||0)+' spare parts to add · '+(c.guns||0)+' guns')));tiles.append(t);}
  const btn=(text,parts,off,done)=>{const b=el('button',actions.children.length?'secondary':'',text);b.dataset.careOff=String(off);b.onclick=()=>act(async()=>{if(!$('gunFinishAccept').checked)throw Error('Tick the backup box first');const r=await api('portSet',{...checkedPanel(data._context),kind:'gunfinishes',parts,acknowledged:true});setTimeout(()=>$('loadGunFinishes').click(),0);return r;},done);actions.append(b);};
  btn(fin?'Add every finish':'Every finish owned',false,!fin,'Finishes added. Undo is available.');
  btn(parts?'Add every spare part too':'Every spare part owned',true,!parts,'Finishes and spare parts added. Undo is available.');
  state();
 }
 $('gunFinishAccept').onchange=state;
 $('loadGunFinishes').onclick=()=>act(async()=>{const c=panelContext();if(!c.id||!c.member)throw Error('Choose a decoded save slot');const d=await api('portRead',{...c,kind:'gunfinishes'});if(!samePanel(c))return null;data={...d,_context:c};draw();return null;},'Guns checked. Nothing changed.');
 const oldButtons=buttonState;buttonState=function(){oldButtons();state();};
 const oldRender=render;render=function(){oldRender();state();};
 state();
})();
