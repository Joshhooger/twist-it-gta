'use strict';
(()=>{
 let context=null,levels=null,loading=false;
 const shortcuts=[['cars','Vehicles','◇'],['weapons','Weapons','⌁'],['clothing','Clothing','♧'],['stats','Statistics','≡'],['compare','Compare & copy','⇄'],['finish','Finish & send','→']];
 for(const [target,label,icon] of shortcuts){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=icon+'  '+label;b.onclick=()=>showTab(target);$('overviewShortcuts').append(b);}
 function line(list,name,value){const row=document.createElement('div'),label=document.createElement('span'),v=document.createElement('strong');row.className='overview-value';label.textContent=name;v.textContent=value;row.append(label,v);list.append(row);}
 function card(name,initial,description,edit){const card=document.createElement('article');card.className='card overview-card';const header=document.createElement('div'),avatar=document.createElement('span'),title=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');header.className='overview-card-heading';avatar.className='overview-avatar '+name.toLowerCase();avatar.textContent=initial;h.textContent=name;p.textContent=description;title.append(h,p);header.append(avatar,title);const list=document.createElement('div');list.className='overview-values';const b=document.createElement('button');b.className='secondary';b.textContent='Edit '+name+' →';b.onclick=edit;card.append(header,list,b);$('overviewCards').append(card);return list;}
 function characterEdit(key){showTab('player');$('loadLevels').onclick();$('pane-player').scrollIntoView({block:'start'});status('Editing '+key+'. Levels for both characters are labelled below.');}
 function draw(){
  $('overviewCards').replaceChildren();const row=slot(),money=row?.money,ready=active()?.format==='decoded'&&!!row&&!row.error;
  for(const who of ['lucia','jason']){const list=card(who==='lucia'?'Lucia':'Jason',who[0].toUpperCase(),'Skills and pocket cash',()=>characterEdit(who==='lucia'?'Lucia':'Jason'));const ch=levels?.characters?.find(c=>c.key===who);for(const key of ['muscle','cardio','focus']){const x=ch?.levels[key];line(list,key==='muscle'?'Strength':key==='cardio'?'Cardio':'Focus',x?x.shown+' / '+(x.max+1):(loading?'Loading…':'Not available'));}const wallet=money?.cash_characters?.find(c=>c.key===who);line(list,'Pocket cash',wallet?.available?fmt(wallet.value):'Not present');}
  const bank=card('Bank','$','Shared finances',()=>showTab('money'));line(bank,'Shared bank',money?.supported?fmt(money.bank):'Not available');line(bank,'Family savings',row?.family_savings!==undefined?fmt(row.family_savings):'Not present');
  for(const b of $('overviewCards').querySelectorAll('button'))b.disabled=busy||!ready;
  $('overviewNote').textContent=!ready?'Open a decoded save to see its values.':levels?.error?'Skills could not be read for this slot. Other sections remain available.':'Values come from the selected slot. Edits and Undo stay in the existing editor controls.';
 }
 async function refresh(){
  if(tab!=='overview')return;
  if(context&&!samePanel(context)){context=null;levels=null;loading=false;}
  if(!context&&active()?.format==='decoded'&&slot()&&!slot().error){const captured=panelContext();context=captured;loading=true;draw();try{const result=await api('levelsRead',captured);if(context===captured&&samePanel(captured))levels=result;}catch(e){if(context===captured&&samePanel(captured))levels={error:e.message};}finally{if(context===captured){loading=false;draw();}}return;}
  draw();
 }
 const oldTab=showTab;showTab=function(name){oldTab(name);if(name==='overview')refresh();};const oldRender=render;render=function(){oldRender();refresh();};const oldState=buttonState;buttonState=function(){oldState();for(const b of $('overviewCards').querySelectorAll('button'))b.disabled=busy||active()?.format!=='decoded'||!slot()||!!slot()?.error;};render();showTab(tab);
})();
