'use strict';
(()=>{
 let comparison=null,selected=new Set(),page=0,generation=0,renderedSessions='';
 const selection=()=>({sourceId:$('compareSourceFile').value,sourceMember:$('compareSourceSlot').value,targetId:$('compareTargetFile').value,targetMember:$('compareTargetSlot').value});
 function fill(select,rows){const old=select.value;select.replaceChildren();option(select,'','Choose…');for(const [value,label] of rows)option(select,value,label);if(rows.some(r=>r[0]===old))select.value=old;}
 function slots(side){const file=sessions.get($('compare'+side+'File').value);fill($('compare'+side+'Slot'),(file?.summary.saves||[]).filter(r=>!r.error).map(r=>[r.member,slotLabel(r)]));}
 function reset(message='Compare the slots to see what can be copied.') {generation++;comparison=null;selected.clear();page=0;$('compareResults').hidden=true;$('compareAccept').checked=false;$('compareStatus').textContent=message;state();}
 function sameContext(){if(!comparison)return false;const q=selection();return ['source','target'].every(side=>q[side+'Id']===comparison[side].id&&q[side+'Member']===comparison[side].member&&sessions.get(q[side+'Id'])?.revision===comparison[side].revision);}
 function state(){
  const q=selection(),ready=q.sourceId&&q.targetId&&q.sourceMember&&q.targetMember;
  $('compareLoad').disabled=busy||!ready||(q.sourceId===q.targetId&&q.sourceMember===q.targetMember);
  $('compareCopy').disabled=busy||!sameContext()||!selected.size||!$('compareAccept').checked;
  for(const side of ['Source','Target'])for(const type of ['Open','File','Slot'])$('compare'+side+type).disabled=busy;
  for(const check of $('compareRows').querySelectorAll('input[type=checkbox]'))check.disabled=busy||check.dataset.copyable!=='true';
 }
 function refresh(){
  const stamp=[...sessions.values()].map(s=>s.id+':'+s.revision+':'+s.format).join('|');
  if(stamp!==renderedSessions){renderedSessions=stamp;for(const side of ['Source','Target']){fill($('compare'+side+'File'),[...sessions.values()].filter(s=>s.format==='decoded').map(s=>[s.id,s.name]));slots(side);}}
  if(comparison&&!sameContext())reset('A selected file or slot changed. Compare again before copying.');state();
  if(tab==='compare'){$('loaded').hidden=false;$('empty').hidden=true;}
 }
 function value(v){if(v===null||v===undefined)return 'Not present';if(typeof v==='boolean')return v?'Yes':'No';if(typeof v==='object')return JSON.stringify(v);return String(v);}
 function display(row,side){const v=row[side];if(v===null||v===undefined)return 'Not present';if(row.category==='Levels')return 'Level '+(Number(v)+1);if(row.category==='Body')return ({0:'Lean',8:'Ripped',12:'Shredded'})[v]||'Unknown shape';if(row.category==='Weapons'&&typeof v==='object')return 'Owned · '+v.parts+' saved parts'+(row.different?' · different equipment':'');if(row.category==='Outfits'&&typeof v==='object')return v.pieces+' pieces · '+(row.different?'different outfit':'same outfit');if(row.category==='World'&&Array.isArray(v))return v.map(x=>String(x).padStart(2,'0')).join(':');if(row.category==='Profile'&&Array.isArray(v))return 'Lucia '+v[0]+' · Jason '+v[1];return value(v);}
 function visible(){const query=$('compareSearch').value.trim().toLowerCase(),category=$('compareCategory').value;return (comparison?.entries||[]).filter(r=>(category==='all'||r.category===category)&&(!$('compareDifferences').checked||r.different)&&(!query||(r.label+' '+r.category+' '+r.detail).toLowerCase().includes(query)));}
 function review(){
  $('compareAccept').checked=false;
  $('compareReview').textContent=comparison?`${selected.size} selected. Copy FROM ${comparison.source.name} (${comparison.source.member.split('/').pop()}) INTO ${comparison.target.name} (${comparison.target.member.split('/').pop()}). One undo step; original backups retained.`:'';
  $('compareSelected').replaceChildren();for(const r of comparison?.entries||[])if(selected.has(r.id)){const li=document.createElement('li');li.textContent=r.label+' → '+display(r,'source');$('compareSelected').append(li);}state();
 }
 function rows(){
  const all=visible(),pages=Math.max(1,Math.ceil(all.length/100));page=Math.min(page,pages-1);$('compareRows').replaceChildren();
  for(const r of all.slice(page*100,(page+1)*100)){
   const tr=document.createElement('tr'),check=document.createElement('input');check.type='checkbox';check.dataset.copyable=String(r.copyable);check.checked=selected.has(r.id);check.disabled=busy||!r.copyable;check.setAttribute('aria-label','Copy '+r.label);
   check.onchange=()=>{if(check.checked&&selected.size>=100){check.checked=false;status('Select up to 100 items per copy.',true);return;}check.checked?selected.add(r.id):selected.delete(r.id);review();};
   const cells=Array.from({length:4},()=>document.createElement('td'));cells[0].append(check);const label=document.createElement('strong');label.textContent=r.label;const detail=document.createElement('small');const note=r.category==='Stats'&&!r.reason?'Copies this statistic. Experimental.':r.category==='Levels'&&!r.reason?'Copies this character’s level.':(r.reason||r.detail);detail.textContent=r.category+(note?' · '+note:'');cells[1].append(label,detail);cells[2].textContent=display(r,'source');cells[3].textContent=display(r,'target');tr.append(...cells);$('compareRows').append(tr);
  }
  $('comparePage').textContent=`Page ${page+1} / ${pages} · ${all.length} items`;$('comparePrevious').disabled=page===0;$('compareNext').disabled=page===pages-1;review();
 }
 async function open(side,files){await act(async()=>{const opened=await api('open',files?{files}:{});for(const s of opened)sessions.set(s.id,s);renderedSessions='';refresh();const s=opened.find(s=>s.format==='decoded');if(s){$('compare'+side+'File').value=s.id;slots(side);$('compare'+side+'Slot').value=(s.summary.saves||[]).find(r=>!r.error)?.member||'';}else if(opened.length){choose(opened[0].id);reset('This file is encrypted. Decrypt it first, then return to Compare & copy.');}reset();showTab('compare');refresh();},'Files opened for comparison.');}
 for(const side of ['Source','Target']){
  $('compare'+side+'Open').onclick=()=>open(side);
  $('compare'+side+'File').onchange=()=>{slots(side);reset();};$('compare'+side+'Slot').onchange=()=>reset();
  const drop=$('compare'+side+'Drop');drop.ondragover=e=>{e.preventDefault();e.stopPropagation();};drop.ondrop=e=>{e.preventDefault();e.stopPropagation();document.body.classList.remove('dragging');const files=[...e.dataTransfer.files].map(f=>window.gta.pathOf(f)).filter(Boolean);if(files.length)open(side,files);};
 }
 $('compareStart').onclick=()=>{showTab('compare');refresh();};
 $('compareLoad').onclick=()=>act(async()=>{const request=++generation;comparison=null;selected.clear();$('compareResults').hidden=true;$('compareStatus').textContent='Reading both slots. This may take a moment…';const data=await api('compareRead',selection());if(request!==generation)return;comparison=data;page=0;fill($('compareCategory'),[['all','All categories'],...[...new Set(data.entries.map(r=>r.category))].map(c=>[c,c])]);$('compareCategory').value='all';$('compareWarnings').textContent=data.warnings.join(' · ');$('compareResults').hidden=false;$('compareStatus').textContent='Select items below. Nothing has been copied yet.';rows();},'Comparison ready. No changes made.');
 for(const id of ['compareSearch','compareCategory','compareDifferences'])$(id).oninput=()=>{page=0;rows();};
 $('comparePrevious').onclick=()=>{page--;rows();};$('compareNext').onclick=()=>{page++;rows();};$('compareClear').onclick=()=>{selected.clear();rows();};
 $('compareSelectPage').onclick=()=>{for(const r of visible().slice(page*100,(page+1)*100))if(r.copyable&&selected.size<100)selected.add(r.id);rows();};$('compareAccept').onchange=state;
 $('compareCopy').onclick=()=>act(async()=>{if(!sameContext())throw Error('Compare again before copying');const targetSlot=comparison.target.member;const result=await api('compareApply',{token:comparison.token,items:[...selected],accepted:$('compareAccept').checked});sessions.set(result.id,result);choose(result.id);member=targetSlot;render();reset('Copied into the destination. Undo is available. Compare again to review more changes.');showTab('compare');refresh();return result;},'Selected items copied into the destination.');
 const oldTab=showTab;showTab=function(name){oldTab(name);document.body.classList.toggle('comparing',name==='compare');};
 const oldRender=render;render=function(){oldRender();refresh();};const oldState=buttonState;buttonState=function(){oldState();state();};refresh();
})();
