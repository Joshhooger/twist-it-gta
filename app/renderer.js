const $=id=>document.getElementById(id),sessions=new Map();let activeId=null,member='',tab='overview',busy=false,bankChoice, cashChoice,carInfo=null,carKey='',carLoading='',proposal=null,profiles=[],polling=false;const selectedCars=new Set(),variantPick={};let pendingMission=null,pendingPlan=null,modsRow=null,modsCar=null,modsData=null,modsBusy=false,wmData=null,wmOpen=null,wmBusy=false,lvData=null,lvPick={},bodyData=null,bodyPick={},exData=null,pgData=null,amData=null,statsContext=null;
const active=()=>sessions.get(activeId),slot=()=>active()?.summary.saves.find(s=>s.member===member);const fmt=n=>'$'+Number(n||0).toLocaleString();
async function api(op,q={}){const r=await window.gta.run(op,q);if(!r.ok)throw Error(r.error);return r.data;}
function status(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
function slotLabel(s){return `${s.slot===null?'Autosave':'Slot '+s.slot} · ${s.label}${s.saved_at?' · '+new Date(s.saved_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):''}`;}
function renderPocketCash(money){const wallets=money?.cash_characters||[];const walletValue=key=>{const r=wallets.find(r=>r.key===key);return r?.available?fmt(r.value):'Not present';};$('cashBalance').textContent=money?walletValue('lucia'):'—';$('cashJasonBalance').textContent=money?walletValue('jason'):'—';const cashSelect=$('cashCharacter'),previousCash=cashSelect.value;cashSelect.replaceChildren();for(const r of wallets){option(cashSelect,r.key,r.name+(r.available?'':' — no cash item'));cashSelect.lastElementChild.disabled=!r.available;}cashSelect.value=wallets.some(r=>r.key===previousCash&&r.available)?previousCash:wallets.find(r=>r.available)?.key||'';}
function setSession(s){if(!s)return;const changed=sessions.get(s.id)?.revision!==s.revision;sessions.set(s.id,s);if(s.id===activeId){if(changed){proposal=null;$('proposal').hidden=true;}carKey='';render();}}

function panelContext(){return {id:activeId,member,revision:active()?.revision};}
function samePanel(c){return !!c&&c.id===activeId&&c.member===member&&c.revision===active()?.revision;}
function checkedPanel(c){if(!samePanel(c))throw Error('The selected file or slot changed. Reopen this panel before editing.');return {...c};}
async function readPanel(op){const c=panelContext();if(!c.id||!c.member)return null;let data;try{data=await api(op,c);}catch(e){data={error:e.message};}return samePanel(c)?{...data,_context:c}:null;}
function panelEdit(button,c){button.dataset.saveEdit='true';button._editContext=c;button.disabled=busy||!samePanel(c);}
function choose(id){$('cheatsAccept').checked=false;$('cheatScopeNote').textContent='Check cheat state to see the affected saves.';activeId=id;member='';bankChoice=undefined;cashChoice=undefined;carKey='';carInfo=null;proposal=null;$('proposal').hidden=true;selectedCars.clear();render();}
function buttonState(){const s=active(),row=slot(),ready=!!row&&!row.error&&!s?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));for(const b of document.querySelectorAll('[data-bank]')){b.disabled=busy||!ready||!row?.money?.supported||(b.dataset.bank!=='max'&&Number(b.dataset.bank)>row.money.max_bank);b.classList.toggle('selected',String(bankChoice)===b.dataset.bank);} $('maxCash').disabled=busy||!ready||!row?.money?.cash_characters?.some(r=>r.key===$('cashCharacter').value&&r.available);$('maxCash').classList.toggle('selected',cashChoice==='max');$('applyMoney').disabled=busy||!ready||bankChoice===undefined&&cashChoice===undefined;$('clearFog').disabled=busy||!ready;$('fillVitals').disabled=busy||!ready;$('addGuns').disabled=busy||!ready;$('fillTanks').disabled=busy||!ready;$('addCars').disabled=busy||!ready||!selectedCars.size;$('undo').disabled=busy||!s?.history.length;$('decrypt').disabled=$('decryptQuick').disabled=busy||!s?.summary.encrypted_containers;$('encrypt').disabled=busy||!s?.summary.saves.length||!s?.hasMetadata||!!s?.summary.encrypted_containers;$('resign').disabled=busy||!s?.summary.encrypted_containers;$('export').disabled=busy||!s;$('sendPs5').disabled=busy||!s||!s.summary?.encrypted_containers;$('ask').disabled=busy||!s;$('importSlot').disabled=busy||!$('donorSlot').value;$('learnCars').disabled=busy||!ready||!$('carDonorSlot').value;}
function render(){const s=active();$('empty').hidden=!!s;$('loaded').hidden=!s;$('fileCount').textContent=sessions.size;$('files').replaceChildren();for(const v of [...sessions.values()].reverse().sort((a,b)=>Number(b.id===activeId)-Number(a.id===activeId))){const b=document.createElement('button');b.className='file-item'+(v.id===activeId?' active':'');const a=document.createElement('strong');a.textContent=v.name;const note=document.createElement('small');note.textContent=(v.format==='encrypted'?'Encrypted':'Decoded')+' · '+v.summary.saves.length+' save slots'+(v.dirty?' · edited':'');b.append(a,note);const x=document.createElement('span');x.className='file-remove';x.title='Remove from list';x.textContent='×';x.onclick=ev=>{ev.stopPropagation();act(async()=>{const r=await api('removeSession',{id:v.id});if(r){sessions.delete(v.id);if(activeId===v.id){activeId=null;const n=sessions.keys().next();if(!n.done)choose(n.value);}}render();return r?undefined:null;},'Removed from the list.');};b.append(x);b.onclick=()=>choose(v.id);$('files').append(b);}if(!s)return;
 $('fileName').textContent=s.name;$('fileState').textContent=s.format==='encrypted'?'Encrypted package':'Decoded · ready to edit';const old=member;$('slot').replaceChildren();for(const r of s.summary.saves)option($('slot'),r.member,slotLabel(r));member=s.summary.saves.some(r=>r.member===old)?old:s.summary.saves[0]?.member||'';$('slot').value=member;$('slot').disabled=!member;$('decryptQuick').hidden=s.format!=='encrypted';$('slotTime').textContent=slot()?.saved_at?new Date(slot().saved_at).toLocaleString():'';
 const money=slot()?.money;$('bankBalance').textContent=money?fmt(money.bank):'—';renderPocketCash(money);$('familyBalance').textContent=slot()?.family_savings!==undefined?fmt(slot().family_savings):'—';$('moneyChoice').textContent=[bankChoice===undefined?'':bankChoice==='max'?'Bank: maximum for this save':'Bank: '+fmt(bankChoice),cashChoice?'Cash ('+$('cashCharacter').selectedOptions[0]?.textContent+'): $20,000':''].filter(Boolean).join(' + ')||'Choose a bank amount, cash, or both.';
 renderDonors();renderAccounts();$('slotList').replaceChildren();for(const row of s.summary.saves){const div=document.createElement('div');div.className='slot-row';div.textContent=slotLabel(row);$('slotList').append(div);} $('history').replaceChildren();for(const h of s.history){const li=document.createElement('li');li.textContent=h.label;$('history').append(li);} const jobs=s.jobs;$('jobs').textContent=jobs.map(j=>`${j.operation==='cloudrepair'?'Fix cloud download':j.operation}: ${j.operation==='cloudrepair'?window.twistJobText(j):j.error||j.status}${j.parts&&!j.ready&&!j.error?` (${j.partsDone} of ${j.parts} back from GarlicSaves)`:''}${j.ready?' · ready':''}`).join('\n');$('checkJob').hidden=!jobs.some(j=>j.id&&!j.ready&&!['failed','rejected','abandoned'].includes(j.status));$('exportNote').textContent=s.format==='encrypted'?'Encrypted package ready to save. Select the same destination account when transferring.':'Encrypt edits first for console use, or save a decoded copy for further work.';buttonState();if(tab==='cars')refreshCars();}
function renderAccounts(){const old=$('account').value,s=active(),owner=[...new Set(s?.summary.accounts.map(a=>a.account_id).filter(Boolean))];$('account').replaceChildren();option($('account'),'','Choose an account');for(const p of profiles)option($('account'),p.id,p.name);for(const id of owner)if(!profiles.some(p=>p.id===id))option($('account'),id,'Save owner · '+id.slice(-4));$('account').value=[...$('account').options].some(o=>o.value===old)?old:'';if(!$('account').value&&owner.length===1)$('account').value=owner[0];}
function renderDonors(){const options=[...sessions.values()].filter(s=>s.id!==activeId);for(const [sid,slotId] of [['slotDonor','donorSlot'],['carDonor','carDonorSlot']]){const old=$(sid).value,previous=$(slotId).value;$(sid).replaceChildren();option($(sid),'','Choose donor ZIP');for(const s of options)option($(sid),s.id,s.name);$(sid).value=options.some(s=>s.id===old)?old:options.at(-1)?.id||'';renderDonorSlots(sid,slotId,previous);}renderImport();}
function renderDonorSlots(sid,slotId,old=''){const d=sessions.get($(sid).value);$(slotId).replaceChildren();for(const r of d?.summary.saves||[])if(r.slot!==null&&!r.error)option($(slotId),r.member,slotLabel(r));if([...$(slotId).options].some(o=>o.value===old))$(slotId).value=old;}
function renderImport(){const d=sessions.get($('slotDonor').value),r=d?.summary.saves.find(r=>r.member===$('donorSlot').value),s=active();if(!r){$('importPreview').textContent=d?.format==='encrypted'?'Select the donor ZIP in the file list and decrypt it first.':'Add a second decoded ZIP to choose a donor.';return;}const occupied=s.summary.saves.some(x=>x.slot===r.slot);$('importPreview').textContent=(occupied?'Replace occupied slot ':'Add slot ')+r.slot+' from '+d.name+'. Its slot number is preserved.';}
function showTab(name){tab=name;for(const b of document.querySelectorAll('[data-tab]')){b.classList.toggle('active',b.dataset.tab===name);b.setAttribute('aria-selected',String(b.dataset.tab===name));}for(const p of document.querySelectorAll('.pane'))p.hidden=p.id!=='pane-'+name;if(name==='cars')refreshCars();if(name==='stats')loadStats().catch(e=>status(e.message,true));if(name==='progress')loadProgress().catch(e=>status(e.message,true));}
async function act(fn,success='Applied. Your original is retained.'){if(busy)return;busy=true;buttonState();status('Working…');try{const r=await fn();if(r?.id)setSession(r);if(r?.session)setSession(r.session);status(r?.output?'Saved: '+r.output:r===null?(success===''?'':'Cancelled.'):success);return r;}catch(e){status(e.message,true);}finally{busy=false;render();}}
async function openFiles(files){return act(async()=>{const rows=await api('open',files?{files}:{});for(const s of rows)sessions.set(s.id,s);if(rows.length)choose(rows[rows.length-1].id);else render();return rows;},'Files opened. Choose a tab to edit.');}
$('open').onclick=$('addFiles').onclick=$('emptyOpen').onclick=()=>openFiles();$('openFolder').onclick=()=>act(async()=>{const rows=await api('openFolder',{});for(const s of rows)sessions.set(s.id,s);if(rows.length)choose(rows[rows.length-1].id);else render();return rows;},'Folder opened. Choose a tab to edit.');let dragCount=0;document.ondragenter=e=>{e.preventDefault();dragCount++;document.body.classList.add('dragging');};document.ondragover=e=>e.preventDefault();document.ondragleave=()=>{if(--dragCount<=0)document.body.classList.remove('dragging');};document.ondrop=e=>{e.preventDefault();dragCount=0;document.body.classList.remove('dragging');try{const files=[...e.dataTransfer.files].map(f=>window.gta.pathOf(f)).filter(Boolean);if(files.length)openFiles(files);else status('Drop a ZIP or save folder from File Explorer.',true);}catch(e){status('Could not open that drop: '+e.message,true);}};
$('slot').onchange=()=>{$('cheatsAccept').checked=false;$('cheatScopeNote').textContent='Check cheat state to see the affected saves.';member=$('slot').value;bankChoice=cashChoice=undefined;carKey='';selectedCars.clear();render();};for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>showTab(b.dataset.tab);
for(const b of document.querySelectorAll('[data-bank]'))b.onclick=()=>{bankChoice=b.dataset.bank==='max'?'max':Number(b.dataset.bank);render();};$('cashCharacter').onchange=()=>{cashChoice=undefined;render();};$('maxCash').onclick=()=>{cashChoice=cashChoice?'': 'max';if(!cashChoice)cashChoice=undefined;render();};
$('applyMoney').onclick=()=>act(async()=>{const r=await api('money',{id:activeId,member,revision:active().revision,bank:bankChoice,cash:cashChoice,cash_character:$('cashCharacter').value||undefined});bankChoice=cashChoice=undefined;return r;});$('undo').onclick=()=>act(()=>api('undo',{id:activeId}),'Undid the last change.');function gunText(rep){return rep.map(c=>`${c.character}: +${c.added.length} guns${c.skipped.length?' · skipped '+c.skipped.length+' ('+c.skipped[0]+(c.skipped.length>1?', …':'')+')':''}`).join('\n');}
function renderStats(rows,total,ctx=panelContext()){statsContext=ctx;const el=$('statsList');el.replaceChildren();
 for(const r of rows){const line=document.createElement('label');line.className='car-option';
  const txt=document.createElement('span');txt.style.flex='1';
  const head=document.createElement('b');head.textContent=r.label||r.stat;txt.append(head);
  if(r.item){const it=document.createElement('span');it.className='muted';it.textContent=' '+r.item;txt.append(it);}
  const sub=document.createElement('small');sub.textContent=r.who+' · '+r.kind+(r.on_screen?'':' · not on the stats screen');txt.append(sub);
  const box=document.createElement(r.kind==='yes / no'?'select':'input');
  if(r.kind==='yes / no'){for(const value of ['true','false']){const choice=document.createElement('option');choice.value=value;choice.textContent=value==='true'?'Yes (true)':'No (false)';box.append(choice);}}else box.type='text';
  box.value=String(r.value);box.style.width='140px';
  const go=document.createElement('button');go.className='secondary';go.textContent='Set';panelEdit(go,ctx);
  go.onclick=()=>act(async()=>{const context=checkedPanel(ctx);let v=box.value.trim();
   if(r.kind==='yes / no'){v=v.toLowerCase();if(!['true','false','yes','no','1','0'].includes(v))throw Error('Choose Yes or No');v=['true','yes','1'].includes(v);}else v=r.kind==='decimal'?Number(v):parseInt(v,10);
   if(typeof v==='number'&&!isFinite(v))throw Error('Enter a number');
   const changed=await api('statsSet',{...context,table:r.table,index:r.index,value:v,expected:r.value,label:r.label+' ('+r.who+')'});setSession(changed);await loadStats();return changed;},'Statistic set. Your original is retained.');
  line.append(txt,box,go);el.append(line);}
 $('statsNote').textContent=total>rows.length?('Showing '+rows.length+' of '+total+' matches. Narrow the search to see the rest.'):(total+' statistic'+(total===1?'':'s')+'.');}
async function loadStats(){if(!activeId||!member)return;const ctx=panelContext(),q=$('statsQuery').value;
 const r=await api('statsList',{id:ctx.id,member:ctx.member,query:q});if(samePanel(ctx)&&$('statsQuery').value===q)renderStats(r.stats,r.total,ctx);}
$('statsSearch').onclick=()=>act(async()=>{await loadStats();return null;},'');
$('statsQuery').onkeydown=e=>{if(e.key==='Enter')$('statsSearch').click();};
function renderProgress(){const el=$('progressList'),note=$('progressNote');el.replaceChildren();
 if(!pgData){note.textContent='Open a save and press Show checklist.';return;}
 const ctx=pgData._context;
 if(pgData.error){note.textContent=pgData.error;return;}
 note.textContent=(pgData.overall===null?'No overall figure in this save.':pgData.overall.toFixed(2)+'% complete')
  +(pgData.agrees?' \u00b7 the 35 lines add up to that figure':' \u00b7 the stored totals do not match; editing is unavailable for this save');
 for(const l of pgData.lines){const row=document.createElement('div');row.className='owned-row';
  const t=document.createElement('span');t.style.flex='1';
  const pct=l.percent===null?'\u2014':l.percent.toFixed(l.percent%1?2:0)+'%';
  t.textContent=l.label;
  const s=document.createElement('small');s.className='muted';
  s.textContent=pct+(l.count===null?'':' \u00b7 '+(l.unit==='dollars'?'$'+l.count.toLocaleString():l.count)+' of '+(l.unit==='dollars'?'$'+l.of.toLocaleString():l.of))+' \u00b7 worth '+l.weight+'% of the total';
  t.append(s);row.append(t);
  if(l.editable&&pgData.agrees){const box=document.createElement('input');box.type='number';box.min=0;box.max=l.of;box.value=l.count;box.style.width='110px';
   const go=document.createElement('button');go.className='quiet';go.textContent='Set';panelEdit(go,ctx);
   go.onclick=()=>act(async()=>{const r=await api('progressSet',{...checkedPanel(ctx),line:l.key,value:Number(box.value)});
    setSession(r);pgData=null;await loadProgress();return r;},'Checklist line set. Your original is retained.');
   row.append(box,go);}
  el.append(row);}}
async function loadProgress(){const data=await readPanel('progressRead');if(!data)return;pgData=data;renderProgress();}
$('loadProgress').onclick=()=>act(async()=>{await loadProgress();return null;},'');
function renderExtras(){const el=$('extrasBody');el.replaceChildren();if(!exData)return;
 const ctx=exData._context;
 if(exData.error){const p=document.createElement('p');p.className='muted';p.textContent=exData.error;el.append(p);return;}
 const t=exData.time,row=document.createElement('div');row.className='row';
 const lab=document.createElement('span');lab.style.flex='1';
 lab.textContent='Clock reads '+String(t.hour).padStart(2,'0')+':'+String(t.minute).padStart(2,'0')+':'+String(t.second).padStart(2,'0')+' on '+t.day+'/'+t.month+'/'+t.year+(t.epoch_agrees?'':' \u00b7 the three copies disagree');
 const hh=document.createElement('input');hh.type='number';hh.min=0;hh.max=23;hh.value=t.hour;hh.style.width='70px';
 const mm=document.createElement('input');mm.type='number';mm.min=0;mm.max=59;mm.value=t.minute;mm.style.width='70px';
 const go=document.createElement('button');go.className='secondary';go.textContent='Set clock';panelEdit(go,ctx);
 go.onclick=()=>act(async()=>{const r=await api('setTime',{...checkedPanel(ctx),hour:Number(hh.value),minute:Number(mm.value),second:0});
  setSession(r);exData=null;await reloadExtras();return r;},'Clock set in all three places. Your original is retained.');
 row.append(lab,hh,mm,go);el.append(row);
 for(const c of exData.characters){const line=document.createElement('div');line.className='owned-row';
  const n=document.createElement('span');n.textContent=c.name+' \u00b7 special ability '+c.meter+' of '+exData.meter_full;
  line.append(n);
  if(!c.full){const b=document.createElement('button');b.className='quiet';b.textContent='Fill';panelEdit(b,ctx);
   b.onclick=()=>act(async()=>{const r=await api('setMeter',{...checkedPanel(ctx),who:c.key});
    setSession(r);exData=null;await reloadExtras();return r;},'Special meter filled. Your original is retained.');
   line.append(b);}
  else{const s=document.createElement('small');s.className='muted';s.textContent='already full';line.append(s);}
  el.append(line);}}
async function reloadExtras(){const data=await readPanel('extrasRead');if(!data)return;exData=data;renderExtras();}
$('loadExtras').onclick=()=>act(async()=>{await reloadExtras();return null;},'');
function renderBody(){const el=$('bodyList');el.replaceChildren();if(!bodyData)return;
 const ctx=bodyData._context;
 if(bodyData.error){const p=document.createElement('p');p.className='muted';p.textContent=bodyData.error;el.append(p);return;}
 for(const ch of bodyData.characters){const row=document.createElement('div');row.className='owned-row';const label=document.createElement('span');label.textContent=ch.name+' · '+(ch.known?ch.shape+' / '+ch.muscle:'Unknown stored shape ('+ch.value+')');const sel=document.createElement('select');sel.className='variant';sel.setAttribute('aria-label',ch.name+' body shape');if(!ch.known)option(sel,String(ch.value),'Keep current unknown shape');for(const c of bodyData.choices)option(sel,String(c.value),c.shape+' / '+c.muscle);sel.value=String(bodyPick[ch.key]??ch.value);sel.onchange=()=>{bodyPick[ch.key]=Number(sel.value);};row.append(label,sel);el.append(row);}
 const go=document.createElement('button');go.textContent='Set body shape';panelEdit(go,ctx);
 go.onclick=()=>act(async()=>{const context=checkedPanel(ctx),choice={};for(const ch of bodyData.characters){const value=bodyPick[ch.key];if(value!==undefined&&value!==ch.value)choice[ch.key]=value;}if(!Object.keys(choice).length)throw Error('Pick a different body shape first');const r=await api('bodySet',{...context,choice});setSession(r);bodyData=null;bodyPick={};await reloadBody();return r;},'Body shape set. Levels are unchanged; your original is retained.');el.append(go);}
async function reloadBody(){const data=await readPanel('bodyRead');if(!data)return;bodyData=data;bodyPick={};renderBody();}
$('loadBody').onclick=()=>act(async()=>{await reloadBody();return null;},'');
function renderLevels(){const el=$('levelsList');el.replaceChildren();if(!lvData)return;
 const ctx=lvData._context;
 if(lvData.error){const p=document.createElement('p');p.className='muted';p.textContent=lvData.error;el.append(p);return;}
 for(const ch of lvData.characters){const h=document.createElement('p');h.style.margin='12px 0 2px';h.style.fontWeight='600';h.textContent=ch.name;el.append(h);
  for(const key of ['muscle','cardio','focus']){const x=ch.levels[key];if(!x)continue;
   const row=document.createElement('div');row.className='owned-row';
   const t=document.createElement('span');t.textContent=x.label+' \u00b7 '+x.shown+' of '+(x.max+1)+(x.agree?'':' \u00b7 the two copies disagree');
   const sel=document.createElement('select');sel.className='variant';
   for(let v=0;v<=x.max;v++)option(sel,String(v),String(v+1));
   const pid=ch.key+':'+key;sel.value=String(lvPick[pid]!==undefined?lvPick[pid]:x.level);
   sel.onchange=()=>{lvPick[pid]=Number(sel.value);};
   row.append(t,sel);el.append(row);}}
 const go=document.createElement('button');go.textContent='Set these levels';panelEdit(go,ctx);
 go.onclick=()=>act(async()=>{const choice={};
  for(const ch of lvData.characters)for(const key of ['muscle','cardio','focus']){const x=ch.levels[key];if(!x)continue;
   const v=lvPick[ch.key+':'+key];if(v!==undefined&&v!==x.level)(choice[ch.key]=choice[ch.key]||{})[key]=v;}
  if(!Object.keys(choice).length)throw Error('Pick a different level first');
  const r=await api('levelsSet',{...checkedPanel(ctx),choice});
  setSession(r);lvPick={};lvData=null;await reloadLevels();return r;},'Levels set in both places. Your original is retained.');
 el.append(go);}
async function reloadLevels(){const data=await readPanel('levelsRead');if(!data)return;lvData=data;lvPick={};renderLevels();}
$('loadLevels').onclick=()=>act(async()=>{await reloadLevels();return null;},'');
$('loadWeaponMods').onclick=()=>act(async()=>{await reloadWeapons();return null;},'');
$('fillVitals').onclick=()=>act(async()=>{const r=await api('vitals',{id:activeId,member,revision:active().revision});const v=r.report;$('playerReport').textContent=`Health ${v.health.before} → ${v.health.after}. Armour pieces filled: ${v.armour.length}. Relationship ${v.relationship?.after??'—'}.`;return r;},'Health and armour maxed. Your original is retained.');
async function cheatState(){const r=await readPanel('cheatState');if(!r)return null;
 const all=$('cheatScope').value==='all',rows=r.saves||[];
 const todo=rows.filter(x=>x.available&&!x.alreadyApplied&&(all||x.selected));
 const resets=todo.reduce((a,x)=>a+(x.resets||0),0);
 $('cheatScopeNote').textContent=rows.length?
  rows.map(x=>(x.slot===null?'Autosave':'Slot '+x.slot)+' · '+(x.label||x.member)+': '+(x.alreadyApplied?'already unlocked':!x.available?'cannot be read':x.resets+' counters would clear')).join(' \u00b7 ')
  +(todo.length?' \u2014 this would change '+todo.length+' save'+(todo.length===1?'':'s')+' and clear '+resets+' progress counters in total.':' \u2014 nothing left to unlock here.')
  :'No decoded saves in this package.';
 return r;}
$('cheatCheck').onclick=()=>act(async()=>{await cheatState();return null;},'');
$('cheatScope').onchange=()=>{$('cheatsAccept').checked=false;buttonState();act(async()=>{await cheatState();return null;},'');};
$('unlockCheats').onclick=()=>act(async()=>{if(!$('cheatsAccept').checked)throw Error('Tick the box first: this clears prerequisite progress');
 const scope=$('cheatScope').value;
 const r=await api('cheats',{id:activeId,member,revision:active().revision,accepted:true,scope});
 const done=(r.report||[]).filter(x=>!x.skipped),skip=(r.report||[]).filter(x=>x.skipped);
 $('playerReport').textContent='Cheat codes unlocked in '+done.length+' save'+(done.length===1?'':'s')+': '
  +done.map(x=>(x.label||x.member)+' ('+x.flags+' flags, '+x.resets+' counters cleared)').join(', ')
  +(skip.length?'. Left alone: '+skip.map(x=>(x.label||x.member)+' \u2014 '+x.skipped).join(', '):'');
 return r;},'Cheat codes unlocked. Your original is retained.');
$('addGuns').onclick=()=>act(async()=>{const r=await api('guns',{id:activeId,member,revision:active().revision});$('playerReport').textContent=gunText(r.report);return r;},'Guns added. Your original is retained.');
$('clearFog').onclick=()=>act(()=>api('fog',{id:activeId,member,revision:active().revision}),'Map fog cleared.');
async function refreshCars(){const s=active();if(!s||!member||s.format==='encrypted'){$('carsNote').textContent='Decrypt your save to edit cars.';$('carChoices').replaceChildren();return;}const key=s.id+':'+s.revision+':'+member;if(carKey===key)return;if(carLoading===key)return;carLoading=key;$('carsNote').textContent='Reading your cars…';try{const data=await api('carState',{id:s.id,member});if(key!==activeId+':'+active()?.revision+':'+member)return;carInfo=data;carKey=key;renderCars();}catch(e){$('carsNote').textContent=e.message;$('carChoices').replaceChildren();}finally{if(carLoading===key)carLoading='';}}
function renderCars(){if(!carInfo)return;const choices=[...carInfo.native.choices.map(c=>({...c,value:'n:'+c.name})),...carInfo.street.map(c=>({...c,value:'l:'+c.key})),...(carInfo.unavailable||[]).map(c=>({...c,value:'u:'+c.model}))];const fill=(id,vals,label)=>{const el=$(id),cur=el.value;el.replaceChildren();option(el,'',label);for(const v of vals)option(el,v,v==='Other'?'Unlisted':v);el.value=vals.includes(cur)?cur:'';};fill('carMake',[...new Set(choices.map(c=>c.make).filter(Boolean))].sort(),'All manufacturers');fill('carType',[...new Set(choices.map(c=>c.category).filter(Boolean))].sort(),'All types');const query=$('carSearch').value.trim().toLowerCase(),fm=$('carMake').value,ft=$('carType').value,sort=$('carSort').value;$('carsNote').textContent=carInfo.owned.length+' vehicles in this save.'+(carInfo.native.problems.length?' '+carInfo.native.problems.join(' '):' Built-in vehicles do not need a donor. Add up to '+carInfo.native.maxAdd+' more.')+(carInfo.unavailable?.length?' '+carInfo.unavailable.length+' catalogue models are shown as unavailable.':'');const by=(a,b)=>String(a||'').localeCompare(String(b||''));const list=choices.filter(c=>query.split(/\s+/).every(word=>[c.name,c.modelName,c.make,c.set].filter(Boolean).join(' ').toLowerCase().includes(word))&&(!fm||c.make===fm)&&(!ft||c.category===ft)).sort((a,b)=>(sort==='name-desc'?by(b.name,a.name):sort==='make'?(by(a.make,b.make)||by(a.name,b.name)):sort==='type'?(by(a.category,b.category)||by(a.name,b.name)):by(a.name,b.name))||by(a.model,b.model));$('carChoices').replaceChildren();for(const c of list){const row=document.createElement('div');row.className='car-option';row.append(vehiclePicture(c));const lab=document.createElement('label');lab.className='car-pick';const box=document.createElement('input');box.type='checkbox';box.checked=selectedCars.has(c.value);box.disabled=busy||!!c.unavailable;box.onchange=()=>{if(c.unavailable)return;if(box.checked)selectedCars.add(c.value);else selectedCars.delete(c.value);buttonState();$('carCount').textContent=selectedCars.size+' selected';};const text=document.createElement('span');text.textContent=c.name;const sub=document.createElement('small');sub.textContent=[c.modelName!==c.name?c.modelName:null,c.category,c.make&&c.make!=='Other'?c.make:null,c.set?c.set+' standout':null,c.unavailable].filter(Boolean).join(' · ');text.append(sub);lab.append(box,text);row.append(lab);if(c.slug){const link=document.createElement('button');link.className='car-link';link.type='button';link.textContent='gtabase';link.disabled=busy;link.onclick=()=>act(()=>api('openUrl',{url:'https://www.gtabase.com/gta-6/vehicles/'+c.slug}),'Opened gtabase in your browser.');row.append(link);}$('carChoices').append(row);}$('carCount').textContent=selectedCars.size?selectedCars.size+' selected':list.length+' vehicle options shown';$('ownedCars').replaceChildren();for(const c of carInfo.owned){const row=document.createElement('div');row.className='owned-row';row.append(vehiclePicture(c,true));const t=document.createElement('span');const bits=[c.name];if(c.plate&&c.plate.trim())bits.push(c.plate.trim());if(c.make&&c.make!=='Other')bits.push(c.make);t.textContent=bits.join(' · ');const rm=document.createElement('button');rm.className='quiet';rm.textContent='Remove';rm.disabled=busy;rm.onclick=()=>act(()=>api('cars',{id:activeId,member,revision:active().revision,kind:'remove',carId:c.carId}),'Car removed from this save.');const md=document.createElement('button');md.className='quiet';md.textContent=modsRow===c.row?'Hide mods':'Mods';md.disabled=busy||modsBusy;md.onclick=()=>toggleMods(c);row.append(t,md,rm);$('ownedCars').append(row);if(modsRow===c.row)$('ownedCars').append(modsPanel());}const old=$('garage').value;$('garage').replaceChildren();for(const g of carInfo.garages)option($('garage'),g.hash,g.name+' · '+(g.occupied||'Empty'));if(carInfo.garages.some(g=>g.hash===old))$('garage').value=old;renderGarage();buttonState();}
function renderAmmo(){const el=$('ammoBody');el.replaceChildren();if(!amData)return;
 const ctx=amData._context;
 if(amData.error){const p=document.createElement('p');p.className='muted';p.textContent=amData.error;el.append(p);return;}
 const fill=document.createElement('button');fill.className='secondary';fill.textContent='Fill every known type';panelEdit(fill,ctx);
 fill.onclick=()=>act(async()=>{const r=await api('ammoSet',{...checkedPanel(ctx),fill:true});
  setSession(r);amData=null;await reloadAmmo();return r;},'Ammunition topped up. Your original is retained.');
 el.append(fill);
 const repair=document.createElement('button');repair.className='secondary';repair.textContent='Make owned weapon variants usable';panelEdit(repair,ctx);
 repair.onclick=()=>act(async()=>{const r=await api('ammoSet',{...checkedPanel(ctx),repairVariants:true});setSession(r);await reloadAmmo();const result=document.createElement('p');result.className='muted';result.textContent=(r.report?.variantsFixed||0)+' owned variant states repaired.'+(r.report?.unlisted?.length?' '+r.report.unlisted.length+' owned variants are not in the save’s unlock lists; those were left unchanged.':'');$('ammoBody').prepend(result);return r;},'Owned variant unlock states checked.');el.append(repair);
 const note=document.createElement('p');note.className='muted';note.textContent='Fill tops up existing ammo. Add missing ammo creates the ten ordinary ammo types plus stun rounds (12) for the chosen character; experimental. It does not add guns or explosives.';el.append(note);
 for(const [ci,name] of [[0,'Lucia'],[1,'Jason']]){const add=document.createElement('button');add.className='secondary';add.textContent='Add missing ammo · '+name;panelEdit(add,ctx);add.onclick=()=>act(async()=>{const r=await api('ammoSet',{...checkedPanel(ctx),addMissing:true,characters:[ci]});setSession(r);await reloadAmmo();return r;},'Missing ordinary ammo checked.');el.append(add);}
 let who='';
 for(const a of amData.ammo){if(a.who!==who){who=a.who;const h=document.createElement('p');h.style.margin='12px 0 2px';h.style.fontWeight='600';h.textContent=who;el.append(h);}
  const row=document.createElement('div');row.className='owned-row';
  const t=document.createElement('span');t.style.flex='1';t.textContent=a.label;
  const s=document.createElement('small');s.className='muted';s.textContent=a.known?'full load '+a.full:'a full load for this type is not known';t.append(s);
  const box=document.createElement('input');box.type='number';box.min=0;box.max=a.max;box.value=a.value;box.style.width='110px';
  const go=document.createElement('button');go.className='quiet';go.textContent='Set';panelEdit(go,ctx);
  go.onclick=()=>act(async()=>{const r=await api('ammoSet',{...checkedPanel(ctx),changes:[{inv:a.inv,index:a.index,value:Number(box.value)}]});
   setSession(r);amData=null;await reloadAmmo();return r;},'Ammunition set. Your original is retained.');
  row.append(t,box,go);el.append(row);}}
async function reloadAmmo(){const data=await readPanel('ammoRead');if(!data)return;amData=data;renderAmmo();}
$('loadAmmo').onclick=()=>act(async()=>{await reloadAmmo();$('ammoBody').scrollIntoView({block:'start',behavior:'instant'});return null;},'');
function renderWeapons(){const el=$('weaponList');el.replaceChildren();if(!wmData)return;
 const ctx=wmData._context;
 if(wmData.error){const p=document.createElement('p');p.className='muted';p.textContent=wmData.error;el.append(p);return;}
 const list=wmData.loadouts||[];
 const head=document.createElement('p');head.className='muted';
 head.textContent=list.length?'Choose a gun, choose a part, then click Fit. Only compatible choices from our recorded data are offered.':'No supported active gun kits were found in this save.';
 el.append(head);let who='';
 for(const w of list){if(w.character!==who){who=w.character;const h=document.createElement('p');h.style.margin='12px 0 2px';h.style.fontWeight='600';h.textContent=who;el.append(h);}
  const key=w.key||(w.character+':'+w.row);const row=document.createElement('div');row.className='owned-row';
  const t=document.createElement('span');t.textContent=w.weapon_name+' \u00b7 '+w.parts.filter(p=>p.fitted).length+' parts fitted';
  const b=document.createElement('button');b.className='quiet';b.textContent=wmOpen===key?'Hide':'Parts';
  b.onclick=()=>{wmOpen=wmOpen===key?null:key;renderWeapons();};
  row.append(t,b);el.append(row);
  if(wmOpen===key){const box=document.createElement('div');box.className='card';box.style.margin='0 0 10px';
   const warn=document.createElement('p');warn.className='muted';warn.style.color='#ffcf7a';
   warn.textContent='Experimental. Fit one part at a time and test it in game. Owned spares are kept. Undo is available.';
   box.append(warn);
   const advanced=document.createElement('details'),advancedTitle=document.createElement('summary');advancedTitle.textContent='Advanced parts — names still being researched';advanced.append(advancedTitle);
   for(const p of w.parts){const line=document.createElement('div');line.className='owned-row';
    const isAdvanced=p.label.startsWith('Part slot ')||p.name.startsWith('Part ');
    const l=document.createElement('span');l.style.flex='1';l.textContent=p.label+' \u00b7 '+p.name+(p.name.startsWith('Part ')?' (name unknown)':p.internalName?' (internal name)':'')+(p.note?' \u00b7 '+p.note:'');
    line.append(l);
    if(p.options.length){const sel=document.createElement('select');sel.className='variant';
     option(sel,'','Choose a part…');for(const o of p.options)option(sel,String(o.part),o.name+(o.owned?' · Owned':'')+(o.name.startsWith('Part ')?' · Name unknown':o.internalName?' · Internal name':''));sel.setAttribute('aria-label',w.weapon_name+' '+p.label);
     const go=document.createElement('button');go.className='quiet';go.textContent='Fit';panelEdit(go,ctx);
     go.onclick=()=>{const v=sel.value;if(!v){status('Pick a part first.',true);return;}
      act(async()=>{const r=await api('weaponModSet',{...checkedPanel(ctx),character:w.character,row:w.row,index:p.index,slot:p.slot,part:Number(v)});
       wmData=null;setSession(r);wmOpen=key;await reloadWeapons();return r;},'Attachment fitted. Experimental \u2014 your original is kept.');};
     line.append(sel,go);}
    else{const n=document.createElement('small');n.className='muted';n.textContent=p.note?'Unavailable':'No other compatible parts';line.append(n);}
    (isAdvanced?advanced:box).append(line);}
   if(advanced.children.length>1)box.append(advanced);
   el.append(box);}}}
async function reloadWeapons(){const data=await readPanel('weaponMods');if(!data)return;wmData=data;renderWeapons();}
function modsPanel(){const box=document.createElement('div');box.className='card';box.style.margin='0 0 10px';
 if(!modsData){const p=document.createElement('p');p.className='muted';p.textContent='Reading this car\u2019s parts\u2026';box.append(p);return box;}
 if(modsData.error){const p=document.createElement('p');p.className='muted';p.textContent=modsData.error;box.append(p);return box;}
 const warn=document.createElement('p');warn.className='muted';warn.style.color='#ffcf7a';
 warn.textContent='Testing. Part swaps are new and unproven \u2014 we cannot promise the game will accept one, or that the car will look any different. Your original save is kept, so you can go back.';
 box.append(warn);
 const head=document.createElement('p');head.className='muted';
 const matched=modsData.parts.length,rest=modsData.children-matched;
 head.textContent=(matched?matched+' of '+modsData.children+' records on this car match a parts list we can read. Choose an available part and click Fit.':'None of the '+modsData.children+' records on this car match a parts list we can read.')+(rest>0?' The other '+rest+' we cannot identify: some will be structural, and some may be swappable in ways our data does not cover yet.':'');
 box.append(head);
 let last='';
 for(const p of modsData.parts){if(p.type!==last){last=p.type;const h=document.createElement('p');h.style.margin='10px 0 2px';h.style.fontWeight='600';h.textContent=p.type;box.append(h);}
  const line=document.createElement('div');line.className='owned-row';
  const l=document.createElement('span');l.textContent=p.name+(p.note?' \u00b7 '+p.note:'');
  line.append(l);
  if(p.options.length){const sel=document.createElement('select');sel.className='variant';
   option(sel,'','Choose a part…');for(const o of p.options)option(sel,String(o.part),o.name);sel.setAttribute('aria-label',p.type);
   const go=document.createElement('button');go.className='quiet';go.textContent='Fit';go.disabled=busy;
   go.onclick=()=>{const v=sel.value;if(!v){status('Pick a part first.',true);return;}
    act(async()=>{const r=await api('carModSet',{id:activeId,member,revision:active().revision,row:modsRow,index:p.index,part:Number(v),modelId:modsCar&&modsCar.modelId});
     modsData=null;reloadMods();return r;},'Part fitted. Untested \u2014 your original is kept.');};
   line.append(sel,go);}
  else{const n=document.createElement('small');n.className='muted';n.textContent='no alternatives in our data';line.append(n);}
  box.append(line);}
 return box;}
async function reloadMods(){if(modsRow===null||!modsCar)return;modsBusy=true;renderCars();
 try{modsData=await api('carMods',{id:activeId,member,row:modsRow,modelId:modsCar.modelId});}
 catch(e){modsData={error:e.message,parts:[],children:0};}
 finally{modsBusy=false;renderCars();}}
async function toggleMods(c){if(modsRow===c.row){modsRow=null;modsCar=null;modsData=null;renderCars();return;}
 modsRow=c.row;modsCar=c;modsData=null;modsBusy=true;renderCars();
 try{modsData=await api('carMods',{id:activeId,member,row:c.row,modelId:c.modelId});}
 catch(e){modsData={error:e.message,parts:[],children:0};}
 finally{modsBusy=false;if(modsRow===c.row)renderCars();}}
function renderGarage(){$('garageCar').replaceChildren();const g=carInfo?.garages.find(g=>g.hash===$('garage').value);for(const c of g?.choices||[])option($('garageCar'),c.key,c.name);$('garageApply').disabled=busy||!$('garageCar').value;$('garageApply').textContent=g?.occupied?'Replace car':'Add car';}
$('carSearch').oninput=renderCars;$('carMake').onchange=renderCars;$('carType').onchange=renderCars;$('carSort').onchange=renderCars;$('garage').onchange=renderGarage;$('addCars').onclick=()=>act(async()=>{const r=await api('cars',{id:activeId,member,revision:active().revision,kind:'add',names:[...selectedCars].filter(x=>x.startsWith('n:')).map(x=>x.slice(2)),keys:[...selectedCars].filter(x=>x.startsWith('l:')).map(x=>x.slice(2)),plate:$('plate').value});selectedCars.clear();return r;});$('fillTanks').onclick=()=>act(()=>api('cars',{id:activeId,member,revision:active().revision,kind:'fuel'}));$('garageApply').onclick=()=>act(()=>api('cars',{id:activeId,member,revision:active().revision,kind:'library',key:$('garageCar').value,garage:$('garage').value}));
for(const [sid,slotId] of [['slotDonor','donorSlot'],['carDonor','carDonorSlot']]){$(sid).onchange=()=>{renderDonorSlots(sid,slotId);renderImport();buttonState();};$(slotId).onchange=()=>{renderImport();buttonState();};}
$('learnCars').onclick=()=>act(async()=>{const r=await api('donorCars',{id:activeId,member,donorId:$('carDonor').value,donorMember:$('carDonorSlot').value});carKey='';return r;},'Donor car recipes are available in your car list.');
function donorRequest(){const d=sessions.get($('slotDonor').value);if(!d)throw Error('Choose a donor ZIP');return {id:activeId,donorId:d.id,donorMember:$('donorSlot').value,revision:active().revision,donorRevision:d.revision};}
$('importSlot').onclick=()=>act(()=>api('importSlot',donorRequest()),'Donor slot imported. Encrypt the combined package in Finish.');
function targetAccount(){return $('customAccount').value.trim()||$('account').value;}
async function cryptoAction(operation){showTab('finish');return act(()=>api('crypto',{id:activeId,operation,account:targetAccount()}),'Job submitted. Progress updates here automatically.');}
for(const op of ['decrypt','encrypt','resign'])$(op).onclick=()=>cryptoAction(op);$('decryptQuick').onclick=()=>cryptoAction('decrypt');$('saveTop').onclick=()=>showTab('finish');$('runCheck').onclick=()=>act(async()=>{const r=await api('diagnose',{id:activeId,text:$('checkText').value});$('checkOut').textContent=r.text;$('copyCheck').disabled=false;return undefined;},'Check finished. Nothing was changed.');$('copyCheck').onclick=async()=>{try{await navigator.clipboard.writeText($('checkOut').textContent);status('Report copied.');}catch{status('Could not copy; select the text instead.');}};$('export').onclick=()=>act(()=>api('export',{id:activeId}));
function planResult(r,planId){if(r.session)setSession(r.session);if(r.text)message('Twist It GTA',r.text);pendingPlan=r.status==='waiting'?{planId,id:r.session?.id||activeId}:null;if(r.plan){showProposal(r);showTab('assistant');}if(r.status==='done'&&r.final){showTab('finish');status('Ready. Choose where to save the console-ready copy.');$('export').onclick();}else if(r.status==='stopped')status('The plan stopped. Nothing after the failed step ran.',true);}
async function resumePlan(){if(!pendingPlan)return;const s=sessions.get(pendingPlan.id),j=s?.jobs.at(-1);if(!j||!(j.ready||['failed','rejected','abandoned'].includes(j.status)))return;const {planId}=pendingPlan;pendingPlan=null;try{const r=await api('resumePlan',{planId,member:activeId===s.id?member:'',donorId:$('slotDonor').value});if(r.status==='waiting'){pendingPlan={planId,id:s.id};return;}if(r.status!=='none')planResult(r,planId);}catch(e){status(e.message,true);}}
async function pollJobs(force=false){if(polling||busy&&!force)return;polling=true;try{for(const s of sessions.values()){const j=s.jobs.findLast(j=>j.id&&!j.ready&&!['failed','rejected','abandoned'].includes(j.status));if(!j)continue;try{const data=await api('poll',{id:s.id,jobId:j.id});setSession(data);if(data.jobs.at(-1)?.ready)status('Service finished. Your package is ready in this window.');}catch(e){j.pollError=e.message;render();status(e.message+' The job is retained; use Check job again.',true);}}if(pendingMission){const request=pendingMission,files=request.decryptIds.map(id=>sessions.get(id));if(files.every(f=>f&&f.format==='decoded')){pendingMission=null;const target=sessions.get(request.targetId);const r=await api('ask',{id:request.targetId,member:target.summary.saves[0]?.member,text:request.request,donorId:request.decryptIds.find(id=>id!==request.targetId)});if(activeId===request.targetId){message('Twist It GTA',r.text);showProposal(r);showTab('assistant');}else status('Decryption finished. Select '+target.name+' to review the mission import.');}else if(files.some(f=>f?.jobs.at(-1)?.error)){pendingMission=null;status('A preparation job needs attention. Check Finish before trying again.',true);}}await resumePlan();}finally{polling=false;}}$('checkJob').onclick=()=>pollJobs(true);setInterval(()=>pollJobs(),5000);
async function refreshLocations(){try{const l=await api('locations');$('workspacePath').textContent=l.workspace;$('exportsPath').textContent=l.exports;}catch(e){status(e.message,true);}}
async function reloadSessions(){sessions.clear();activeId=null;const rows=await api('list');for(const s of rows)sessions.set(s.id,s);if(rows.length)choose(rows.at(-1).id);else render();}
$('assistantTop').onclick=()=>showTab('assistant');$('settingsOpen').onclick=()=>{refreshLocations();$('settings').showModal();};
$('workspaceChange').onclick=()=>act(async()=>{const r=await api('chooseLocation',{which:'workspace'});if(r){await refreshLocations();await reloadSessions();}return r;},'Working files moved. The old folder is kept as a backup.');
$('exportsChange').onclick=()=>act(async()=>{const r=await api('chooseLocation',{which:'exports'});if(r)await refreshLocations();return r;},'Save a copy will start in the new folder.');
$('workspaceOpen').onclick=()=>act(()=>api('openLocation',{which:'workspace'}));$('exportsOpen').onclick=()=>act(()=>api('openLocation',{which:'exports'}));
$('settingsClose').onclick=()=>$('settings').close();$('settingsSave').onclick=()=>act(async()=>{const r=await api('settings',{garlic:$('garlicKey').value,gemini:$('geminiKey').value});$('garlicKey').value=$('geminiKey').value='';$('keyState').textContent='GarlicSaves: '+(r.garlic?'ready':'key needed')+' · Online answers: '+(r.gemini?'ready':'optional');$('settings').close();return r;},'Settings applied for this session.');$('reuseKey').onclick=()=>act(()=>api('reuseGarlic'),'Existing GarlicSaves key loaded.');
function showProposal(r){proposal=r.plan||null;$('proposal').hidden=!proposal;$('proposalText').textContent=proposal?.label||'';$('applyProposal').textContent=proposal?.kind==='multi'?(proposal.steps.length>1?'Run this plan':'Do it'):'Apply this edit';}
function message(who,text){const p=document.createElement('div');p.className='message';const label=document.createElement('strong');label.textContent=who;p.append(label,document.createTextNode(text));$('messages').append(p);$('messages').scrollTop=$('messages').scrollHeight;}
$('askForm').onsubmit=e=>{e.preventDefault();act(async()=>{const text=$('question').value;message('You',text);const r=await api('ask',{id:activeId,member,text,consent:$('onlineConsent').checked,donorId:$('slotDonor').value,donorMember:$('donorSlot').value});message('Twist It GTA',r.text);if(r.selectMember){member=r.selectMember;render();}showProposal(r);$('question').value='';return r;},'Answer ready.');};
$('applyProposal').onclick=()=>act(async()=>{if(!proposal)throw Error('No proposed edit');let r;if(proposal.kind==='multi'){const planId=proposal.planId;r=await api('runPlan',{planId});if(!r)return null;proposal=null;$('proposal').hidden=true;planResult(r,planId);return r;}if(proposal.kind==='money')r=await api('money',{id:activeId,member,revision:active().revision,bank:proposal.bank,cash:proposal.cash});else if(proposal.kind==='fog')r=await api('fog',{id:activeId,member,revision:active().revision});else if(proposal.kind==='cars')r=await api('cars',{id:activeId,member,revision:active().revision,kind:'add',names:proposal.names});else if(proposal.kind==='importSlot')r=await api('importSlot',proposal.donorId?{id:proposal.targetId,donorId:proposal.donorId,donorMember:proposal.donorMember,revision:proposal.revision,donorRevision:proposal.donorRevision,donorHash:proposal.donorHash,mission:proposal.mission}:donorRequest());else if(proposal.kind==='prepareMissionImport'){r=await api('prepareMissionImport',proposal);if(r){for(const file of r.sessions||[])setSession(file);if(r.error)throw Error(r.error);pendingMission={request:r.request,targetId:r.targetId,decryptIds:r.decryptIds};}}proposal=null;$('proposal').hidden=true;return r;});
async function initialize(){const [rows,p]=await Promise.all([api('list'),api('profiles')]);profiles=p.accounts;for(const s of rows)sessions.set(s.id,s);$('keyState').textContent='GarlicSaves: '+(p.garlic?'ready':'key needed')+' · Online answers: '+(p.gemini?'ready':'optional');if(rows.length)choose(rows.at(-1).id);else render();}
initialize().then(()=>api('startupReady')).catch(e=>{status(e.message,true);api('startupFailed',{message:e.message}).catch(()=>{});});
const startupAudio=new Audio('assets/startup.wav');startupAudio.volume=.6;if(window.gta.testMode)startupAudio.muted=true;
let startupSound=true;try{startupSound=localStorage.getItem('twistit-gta.startupSound')!=='off';}catch{}
function soundState(){$('soundToggle').textContent='Startup sound: '+(startupSound?'on':'off');$('soundToggle').setAttribute('aria-pressed',String(startupSound));}
async function playSound(){startupAudio.pause();startupAudio.currentTime=0;try{await startupAudio.play();}catch{status('Open Settings and choose Replay startup sound.');}}
$('soundToggle').onclick=()=>{startupSound=!startupSound;try{localStorage.setItem('twistit-gta.startupSound',startupSound?'on':'off');}catch{}if(!startupSound)startupAudio.pause();soundState();};$('soundReplay').onclick=playSound;soundState();if(startupSound)playSound();

// While a GarlicSaves job is still running, nothing that saves, sends or changes the file may be used:
// the package isn't finished yet.
{const _buttonState=buttonState;buttonState=function(){_buttonState();const s=active();const running=!!s&&s.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));for(const id of ['export','sendPs5','saveTop','undo','encrypt','decrypt','decryptQuick','resign']){const e=document.getElementById(id);if(e&&running){e.disabled=true;e.title='Wait: GarlicSaves is still working on this file';}else if(e&&e.title==='Wait: GarlicSaves is still working on this file')e.title='';}const note=document.getElementById('exportNote');if(note&&running)note.textContent='Still processing with GarlicSaves. Saving and sending unlock when it finishes.';};}


// finish-sound-v1: user-selected excerpt, 0:06 through the source end.
const finishAudio=new Audio('assets/finish.wav');finishAudio.preload='auto';finishAudio.volume=.6;if(window.gta.testMode)finishAudio.muted=true;
let finishSoundEnabled=true;try{finishSoundEnabled=localStorage.getItem('twistit-gta.finishSound')!=='off';}catch{}
function finishSoundState(){const button=$('finishSoundToggle');button.textContent='Finish sound: '+(finishSoundEnabled?'on':'off');button.setAttribute('aria-pressed',String(finishSoundEnabled));}
async function playFinishSound(){if(!finishSoundEnabled)return;startupAudio.pause();finishAudio.pause();finishAudio.currentTime=0;try{await finishAudio.play();}catch{/* Audio must never interrupt the save workflow. */}}
$('finishSoundToggle').onclick=()=>{finishSoundEnabled=!finishSoundEnabled;try{localStorage.setItem('twistit-gta.finishSound',finishSoundEnabled?'on':'off');}catch{}if(!finishSoundEnabled)finishAudio.pause();finishSoundState();};
for(const button of [$('saveTop'),document.querySelector('[data-tab="finish"]')]){if(!button)continue;const previous=button.onclick;button.onclick=function(event){const result=previous?.call(this,event);void playFinishSound();return result;};}
finishSoundState();

// A read is allowed during a remote job; edits remain locked. Clear panels when their source changes.
{const previous=render;render=function(){previous();if(statsContext&&!samePanel(statsContext)){statsContext=null;$('statsList').replaceChildren();$('statsNote').textContent='Selection changed. Search statistics again.';}for(const [data,el,clear] of [[bodyData,'bodyList',()=>{bodyData=null;bodyPick={};}],[lvData,'levelsList',()=>{lvData=null;lvPick={};}],[exData,'extrasBody',()=>{exData=null;}],[pgData,'progressList',()=>{pgData=null;}],[amData,'ammoBody',()=>{amData=null;}],[wmData,'weaponList',()=>{wmData=null;wmOpen=null;}]])if(data&&!samePanel(data._context)){clear();$(el).replaceChildren();if(el==='progressList')$('progressNote').textContent='Selection changed. Show the checklist again.';}};}
{const previous=buttonState;buttonState=function(){previous();const running=active()?.jobs.some(j=>!['done','failed','rejected','abandoned'].includes(j.status));for(const b of document.querySelectorAll('[data-save-edit]'))b.disabled=busy||!!running||!samePanel(b._editContext)||b.dataset.careOff==='true'||(!!b.closest('.car-care')&&!$('vehicleExtrasAccept')?.checked);for(const id of ['loadBody','loadLevels','loadExtras','loadAmmo','loadWeaponMods','loadProgress'])$(id).disabled=busy||!slot()||!!slot()?.error;};}
