'use strict';
(()=>{
 const anchor=$('loadToolFlags')?.closest('.card');if(!anchor)return;
 const card=document.createElement('section');card.className='card';card.id='inventoryToolsCard';
 card.innerHTML='<div class="pane-heading"><div><h3>Tools in your inventory</h3><p>Give the actual tools to Lucia or Jason. Existing tools stay as they are.</p></div><button id="loadInventoryTools" class="secondary">Check tools</button></div><label>Character<select id="inventoryToolsWho"><option value="lucia">Lucia</option><option value="jason">Jason</option><option value="both">Both characters</option></select></label><p id="inventoryToolsSummary" class="muted">Check tools for this save slot.</p><div id="inventoryToolsRows" class="care-rows"></div><label class="online-consent"><input id="inventoryToolsAccept" type="checkbox"> I have a backup. These inventory grants are experimental.</label><button id="giveAllInventoryTools" disabled>Give all tools</button><p class="muted">This adds recorded item rows and child parts. Story/acquire flags are separate; some tools may still need their story unlock. The slim jim, snap gun and cutoff tool also get the game’s own unlock value when theirs is still off. Undo is available.</p>';
 anchor.before(card);card.hidden=anchor.hidden;new MutationObserver(()=>{card.hidden=anchor.hidden;}).observe(anchor,{attributes:true,attributeFilter:['hidden']});
 const title=anchor.querySelector('h3');if(title)title.textContent='Advanced tool unlock flags';
 let data=null,context=null;
 const selected=()=>data?.characters.filter(c=>$('inventoryToolsWho').value==='both'||c.key===$('inventoryToolsWho').value)||[];
 function state(){
  const waiting=busy||!activeId||active()?.format!=='decoded'||!slot()||!!slot().error||active()?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));
  $('loadInventoryTools').disabled=waiting;$('inventoryToolsWho').disabled=busy;
  const ready=!waiting&&!!data&&samePanel(context)&&$('inventoryToolsAccept').checked;
  for(const b of card.querySelectorAll('button[data-tool]'))b.disabled=!ready||b.dataset.off==='true';
  const chars=selected(),all=chars.flatMap(c=>c.tools);
  $('giveAllInventoryTools').disabled=!ready||!all.some(t=>t.canGive)||all.some(t=>t.reason);
 }
 function clear(){data=null;context=null;$('inventoryToolsRows').replaceChildren();$('inventoryToolsAccept').checked=false;$('inventoryToolsSummary').textContent='Check tools for this file and save slot.';state();}
 function renderTools(){
  const chars=selected();$('inventoryToolsRows').replaceChildren();if(!chars.length)return;
  for(const t of chars[0].tools){
   const states=chars.map(c=>({name:c.name,...c.tools.find(x=>x.key===t.key)})),owned=states.filter(x=>x.owned).length,reason=states.find(x=>x.reason);
   const row=document.createElement('div');row.className='care-row';row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px';
   const name=document.createElement('strong');name.textContent=t.label;
   const status=document.createElement('span');status.className='muted';status.textContent=reason?reason.name+': '+reason.reason:owned===chars.length?'In inventory':owned?'In inventory for '+states.filter(x=>x.owned).map(x=>x.name).join(', '):'Not in inventory';
   const b=document.createElement('button');b.className='secondary';b.dataset.tool=t.key;b.dataset.off=String(owned===chars.length||!!reason);b.textContent=owned===chars.length?'Already owned':'Give';b.onclick=()=>give([t.key]);row.append(name,status,b);$('inventoryToolsRows').append(row);
  }
  const total=chars.reduce((n,c)=>n+c.tools.filter(t=>t.owned).length,0);$('inventoryToolsSummary').textContent=total+' of '+chars.length*chars[0].tools.length+' tool entries in inventory for '+chars.map(c=>c.name).join(' and ')+'.';state();
 }
 async function load(){const c=panelContext();if(!c.id||!c.member)throw Error('Choose a decoded save slot');const r=await api('portRead',{...c,kind:'toolitems'});if(!samePanel(c))return null;data=r;context=c;renderTools();return null;}
 function give(toolKeys){return act(async()=>{if(!$('inventoryToolsAccept').checked||!data)throw Error('Check tools and tick the backup box first');const c=checkedPanel(context),character=$('inventoryToolsWho').value;const result=await api('portSet',{...c,kind:'toolitems',character,toolKeys,acknowledged:true});setTimeout(()=>$('loadInventoryTools').click(),0);return result;},'Tool inventory updated. Existing tools retained. Undo is available.');}
 $('loadInventoryTools').onclick=()=>act(load,'Tool inventory checked. Nothing changed.');
 $('inventoryToolsWho').onchange=()=>{$('inventoryToolsAccept').checked=false;renderTools();};$('inventoryToolsAccept').onchange=state;
 $('giveAllInventoryTools').onclick=()=>give(selected()[0].tools.map(t=>t.key));
 const oldRender=render;render=function(){oldRender();if(context&&!samePanel(context))clear();state();};const oldState=buttonState;buttonState=function(){oldState();state();};state();
})();
