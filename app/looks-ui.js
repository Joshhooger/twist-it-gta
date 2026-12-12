'use strict';
(()=>{
 const pane=$('pane-clothing'),nav=pane.querySelector('.section-switcher');if(!nav)return;
 const tab=document.createElement('button');tab.id='looksTab';tab.className='secondary';tab.textContent='Looks';nav.append(tab);
 const card=document.createElement('section');card.id='looksCard';card.className='card';card.hidden=true;
 card.innerHTML='<div class="pane-heading"><div><h3>Change a character\'s look</h3><p>Choose a full look, a face look or a body look for Lucia or Jason. Saved outfits are kept.</p></div><button id="loadLooks" class="secondary">Load looks</button></div><div class="row"><label>Lucia<select id="looksLucia"><option value="">Keep current look</option></select></label><label>Jason<select id="looksJason"><option value="">Keep current look</option></select></label></div><p id="looksSummary" class="muted">Load looks for your selected save slot.</p><p id="looksReview" role="status"></p><label hidden><input id="looksAccept" type="checkbox"> I have a backup and understand this look change is experimental.</label><button id="applyLook" disabled>Apply look</button><p class="muted">Test status is shown for your selection. Body-only and face-only presets were seen in game; applying them to another save remains experimental. If a look does not appear immediately, load another save and return. Extra barber entries are tidied. Undo is available.</p>';
 nav.after(card);let data=null,context=null;const applied=new Map();
 const sessionKey=()=>activeId+':'+member;
 const appliedHere=()=>{const a=applied.get(sessionKey());return a?.revision===active()?.revision?a:null;};
 const describe=id=>{const l=byId(id);return l?l.name+' — '+({full:'Face and body',face:'Face',body:'Body'}[l.kind]||'Face and body'):'Saved look';};
 const change=who=>pick(who)&&pick(who)!==appliedHere()?.ids[who]?pick(who):'';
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
 function state(){const waiting=busy||!activeId||active()?.format!=='decoded'||!slot()||!!slot()?.error||active()?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));$('loadLooks').disabled=waiting;const ready=!waiting&&!!data&&samePanel(context);for(const id of ['looksLucia','looksJason'])$(id).disabled=!ready;$('applyLook').disabled=!ready||!(change('lucia')||change('jason'));}
 function review(){const a=appliedHere(),parts=[];for(const who of ['lucia','jason']){const chosen=change(who);if(chosen)parts.push(who[0].toUpperCase()+who.slice(1)+': '+describe(a?.ids[who])+' (old) → '+describe(chosen)+' (new)');}
  $('looksReview').textContent=parts.length?'Not applied yet: '+parts.join('; ')+'. '+(tested()?'This selection was tested in game.':'Experimental: check this selection in game.'):(a?.transitions.length?'Applied: '+a.transitions.join('; ')+'. Undo is available.':'Choose a look for Lucia, Jason or both.');state();}
 function fill(retain){const a=appliedHere();for(const [who,id] of [['lucia','looksLucia'],['jason','looksJason']]){const sel=$(id);sel.replaceChildren(new Option('Keep current look',''));for(const l of data.looks.filter(l=>l.character===who))sel.append(new Option(l.name+' · '+({full:'Face and body',face:'Face',body:'Body'}[l.kind]||'Face and body'),l.id));const chosen=retain?.[who]??a?.ids[who]??'';if([...sel.options].some(o=>o.value===chosen))sel.value=chosen;}
 const b=data.barber||{},extra=Object.entries(b).filter(([,v])=>Object.values(v).some(n=>n>1)).map(([k])=>k[0].toUpperCase()+k.slice(1));$('looksSummary').textContent=data.looks.length+' looks available.'+(extra.length?' '+extra.join(' and ')+' have extra barber entries; they will be tidied.':'');review();}
 function clear(){data=null;context=null;for(const id of ['looksLucia','looksJason'])$(id).replaceChildren(new Option('Keep current look',''));$('looksSummary').textContent='Load looks for this file and save slot.';review();}
 $('loadLooks').onclick=()=>act(async()=>{const ctx=panelContext(),retain=samePanel(context)?{lucia:pick('lucia'),jason:pick('jason')}:null;const result=await api('portRead',{...ctx,kind:'looks'});if(!samePanel(ctx))return null;data=result;context=ctx;fill(retain);return null;},'Looks loaded. Nothing changed.');
 $('looksLucia').onchange=review;$('looksJason').onchange=review;$('looksAccept').onchange=state;
 $('applyLook').onclick=()=>act(async()=>{const ctx=checkedPanel(context),key=ctx.id+':'+ctx.member,old=appliedHere(),ids={...(old?.ids||{})},transitions=[];const lucia=change('lucia'),jason=change('jason');if(!lucia&&!jason)throw Error('Choose a new look first');for(const [who,id] of [['lucia',lucia],['jason',jason]])if(id){transitions.push(who[0].toUpperCase()+who.slice(1)+': '+describe(ids[who])+' (old) → '+describe(id)+' (new)');ids[who]=id;}const result=await api('portSet',{...ctx,kind:'look',luciaLook:lucia,jasonLook:jason,acknowledged:true});applied.set(key,{revision:result.revision,ids,transitions});return result;},'Look applied. Before and after are shown below. Undo is available.');

 const oldRender=render;render=function(){oldRender();if(context&&!samePanel(context))clear();state();maybeLoad();};const oldState=buttonState;buttonState=function(){oldState();state();};state();
})();
