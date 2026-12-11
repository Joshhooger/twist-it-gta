'use strict';
(()=>{
 const pane=$('pane-clothing'),nav=pane.querySelector('.section-switcher');if(!nav)return;
 const tab=document.createElement('button');tab.id='looksTab';tab.className='secondary';tab.textContent='Looks';nav.append(tab);
 const card=document.createElement('section');card.id='looksCard';card.className='card';card.hidden=true;
 card.innerHTML='<div class="pane-heading"><div><h3>Change a character\'s look</h3><p>Choose a full look, a face look or a body look for Lucia or Jason. Saved outfits are kept.</p></div><button id="loadLooks" class="secondary">Load looks</button></div><div class="row"><label>Lucia<select id="looksLucia"><option value="">Keep current look</option></select></label><label>Jason<select id="looksJason"><option value="">Keep current look</option></select></label></div><p id="looksSummary" class="muted">Load looks for your selected save slot.</p><p id="looksReview" role="status"></p><label hidden><input id="looksAccept" type="checkbox"> I have a backup and understand this look change is experimental.</label><button id="applyLook" disabled>Apply look</button><p class="muted">Test status is shown for your selection. Body-only and face-only presets were seen in game; applying them to another save remains experimental. If a look does not appear immediately, load another save and return. Extra barber entries are tidied. Undo is available.</p>';
 nav.after(card);let data=null,context=null;
 const others=()=>[...nav.querySelectorAll('button')].filter(b=>b!==tab);
 function mode(){for(const c of pane.querySelectorAll('section.card'))if(c!==card&&c.id==='prebuiltOutfitsCard')c.hidden=true;for(const id of ['clothingItemCatalogue','loadClothing'])if($(id))$(id).hidden=true;for(const cls of ['.clothing-workspace','.clothing-experiment']){const el=pane.querySelector(cls);if(el)el.hidden=true;}card.hidden=false;for(const b of nav.querySelectorAll('button'))b.classList.toggle('selected',b===tab);}
 tab.onclick=()=>{mode();state();maybeLoad();};
 for(const b of others()){const old=b.onclick;b.onclick=(...a)=>{card.hidden=true;tab.classList.remove('selected');if(old)return old(...a);};}
 const pick=who=>$(who==='lucia'?'looksLucia':'looksJason').value;
 const byId=id=>data?.looks.find(l=>l.id===id);
 let lastAttempt='';
 const stamp=()=>activeId+':'+member+':'+active()?.revision;
 function maybeLoad(){
  if(card.hidden||busy||$('loadLooks').disabled||(data&&samePanel(context)))return;
  const key=stamp();if(lastAttempt===key)return;lastAttempt=key;
  setTimeout(()=>{if(card.hidden||stamp()!==key)return;if(busy){lastAttempt='';return;}$('loadLooks').click();},0);
 }
 function tested(){const ids=[pick('lucia'),pick('jason')].filter(Boolean).sort();return !!data?.tested.some(t=>[...t].sort().join()===ids.join());}
 function state(){const waiting=busy||!activeId||active()?.format!=='decoded'||!slot()||!!slot()?.error||active()?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));$('loadLooks').disabled=waiting;const ready=!waiting&&!!data&&samePanel(context);for(const id of ['looksLucia','looksJason'])$(id).disabled=!ready;$('applyLook').disabled=!ready||!(pick('lucia')||pick('jason'));}
 function review(){const l=byId(pick('lucia')),j=byId(pick('jason'));if(!l&&!j){$('looksReview').textContent='Choose a look for Lucia, Jason or both.';}else{const parts=[];if(l)parts.push('Lucia -> '+l.name+' ('+l.description+')');if(j)parts.push('Jason -> '+j.name+' ('+j.description+')');$('looksReview').textContent=parts.join('; ')+'. '+(tested()?'This combination was tested in game.':'Untested: check it in game before relying on it.');}state();}
 function fill(){for(const [who,id] of [['lucia','looksLucia'],['jason','looksJason']]){const sel=$(id);sel.replaceChildren(new Option('Keep current look',''));for(const l of data.looks.filter(l=>l.character===who))sel.append(new Option(l.name+' · '+({full:'Face and body',face:'Face',body:'Body'}[l.kind]||'Face and body'),l.id));}const b=data.barber||{},extra=Object.entries(b).filter(([,v])=>Object.values(v).some(n=>n>1)).map(([k])=>k[0].toUpperCase()+k.slice(1));$('looksSummary').textContent=data.looks.length+' looks available.'+(extra.length?' '+extra.join(' and ')+' '+(extra.length>1?'have':'has')+' extra barber entries; they will be tidied.':'');review();}
 function clear(){data=null;context=null;for(const id of ['looksLucia','looksJason'])$(id).replaceChildren(new Option('Keep current look',''));$('looksSummary').textContent='Load looks for this file and save slot.';review();}
 $('loadLooks').onclick=()=>act(async()=>{const ctx=panelContext();const result=await api('portRead',{...ctx,kind:'looks'});if(!samePanel(ctx))return null;data=result;context=ctx;fill();return null;},'Looks loaded. Nothing changed.');
 $('looksLucia').onchange=review;$('looksJason').onchange=review;$('looksAccept').onchange=state;
 $('applyLook').onclick=()=>act(async()=>{const result=await api('portSet',{...checkedPanel(context),kind:'look',luciaLook:pick('lucia'),jasonLook:pick('jason'),acknowledged:true});setTimeout(()=>$('loadLooks').click(),0);return result;},'Look applied. Load the save in game to check it. Undo is available.');
 const oldRender=render;render=function(){oldRender();if(context&&!samePanel(context))clear();state();maybeLoad();};const oldState=buttonState;buttonState=function(){oldState();state();};state();
})();
