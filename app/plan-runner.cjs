// Runs a planner result through the app's existing validated operations, one step at a time.
// One confirmation covers the whole plan; GarlicSaves jobs pause the plan until they finish.
'use strict';
const crypto=require('crypto');
const P=require('./intent-planner.cjs');
const {missionPlan}=require('./mission-plans.cjs');

function createPlanner({engine,confirm,keys}){
 const plans=new Map(),followups=new Map();

 async function vehicleContext(s,member){
  if(!member||s.summary.encrypted_containers)return {carNames:[],carOptions:[]};
  try{const data=await engine.carState(s.id,member),owned=data.owned||[],catalog=data.native.catalog||data.native.choices||[];
   const carOptions=[...catalog.map(c=>{const o=owned.find(o=>String(o.model)===String(c.model));return {...c,kind:'native',alreadyPresent:!!o,occupiedBy:o?.name,blocked:c.blocked||(data.native.problems?.length?data.native.problems.join('; '):null)};}),
    ...(data.street||[]).map(c=>({...c,kind:'street'})),...owned.map(c=>({...c,kind:'owned',owned:true,category:c.category||catalog.find(x=>String(x.model)===String(c.model))?.category}))];
   return {carNames:[...new Set(carOptions.map(c=>c.name))],carOptions};
  }catch(e){return {carNames:[],carOptions:[],carLookupError:e.message};}
 }
 function profiles(){return keys.profiles();}
 async function context(s,member,donorId){
  const view=engine.view(s),saves=view.summary.saves.filter(x=>!x.error);
  const carMember=member||(saves.length===1?saves[0].member:saves.find(x=>x.slot!==null)?.member)||'';
  return {base:view,files:engine.list(),member:member||'',profiles:profiles(),ownerAccounts:[...new Set(view.summary.accounts.map(a=>a.account_id).filter(Boolean))],...await vehicleContext(s,carMember),missionPlan,donorId,selfNames:keys.selfNames()};
 }
 function keep(sessionId,question,result){
  if(result.questions||result.choices){followups.set(sessionId,{question,intent:result.intent,kind:result.followupKind,carQuestion:result.carQuestion});}else followups.delete(sessionId);
  if(result.plan?.kind==='multi'){const id=crypto.randomUUID();plans.set(id,{...result.plan,planId:id,intent:result.intent,question,next:0,done:[]});result.plan.planId=id;}
  return result;
 }

 // Returns a planner answer, or null when the message isn't a request the planner handles.
 async function ask(s,q,question){
  const prev=followups.get(s.id);
  const looksNew=/\b(import|extract|copy|bring|take|add|put|give|max|clear|fog|encrypt|resign|decrypt|money|cash|bank)\b/i.test(question);
  if(prev&&!looksNew&&question.length<120){
   // A short reply to a question we asked: patch the stored intent instead of re-reading everything.
   const it=structuredClone(prev.intent);let member=q.member;
   const slot=question.match(/\bslot\s*(\d{1,2})\b/i),time=question.match(/\b(\d{1,2}:\d{2})\b/),hex=question.match(/\b[0-9a-f]{16}\b/i);
   if(prev.kind==='car'){
    const V=require('./assistant-vehicles.cjs'),options=prev.carQuestion?.choices||[];let selected;
    if(/^yes[.!]?$/i.test(question)&&options.length===1)selected=options[0].name;
    else if(/^\d+$/.test(question.trim()))selected=options[Number(question.trim())-1]?.name;
    else{const r=V.resolveVehicle(question,{carOptions:options});selected=r.match?.name;if(!selected)selected=question;}
    it.cars=it.cars.map(c=>c===prev.carQuestion.query?selected:c);
    const ctx=await context(s,member,q.donorId);ctx.question=prev.question;const r=P.resolve(it,ctx);r.intent=it;return keep(s.id,prev.question,r);
   }
   if(prev.kind==='donor'&&/^(try again|retry|done|ready|opened|added|yes)[.!]?$/i.test(question.trim())){
    const ctx=await context(s,member,q.donorId);ctx.question=prev.question;const r=P.resolve(it,ctx);r.intent=it;return keep(s.id,prev.question,r);
   }
   if(slot){if(it.mission)it.mission.slot=Number(slot[1]);else{const row=s.summary.saves.find(x=>x.slot===Number(slot[1]));if(row)member=row.member;}}
   if(time&&it.mission)it.mission.time=time[1];
   if(hex)it.account=hex[0].toLowerCase();else if(!slot&&!time)it.account=question.replace(/[.!?]/g,'').replace(/^(it'?s|for|to)\s+/i,'').trim();
   const ctx=await context(s,member,q.donorId);ctx.question=prev.question;const r=P.resolve(it,ctx);r.intent=it;if(r.plan&&member!==q.member)r.selectMember=member;
   return keep(s.id,prev.question+' / '+question,r);
  }
  const ctx=await context(s,q.member,q.donorId);
  const r=await P.understand(question,ctx,{key:keys.gemini(),consent:!!q.consent});
  const it=r.intent,empty=!it.vitals&&!it.guns&&!it.money&&!it.fog&&!it.cars.length&&!it.mission&&!it.account&&it.deliver==='none';
  if(empty&&!r.questions)return followups.delete(s.id),null;
  return keep(s.id,question,r);
 }

 function describe(p,s){
  const crypto=p.steps.filter(x=>['decrypt','encrypt','resign'].includes(x.kind));
  return [`File: ${s.name}`,p.targetSlot!=null?`Slot: ${p.targetSlot}`:'', '',p.label,'',
   crypto.length?`GarlicSaves: this package is uploaded for ${crypto.map(x=>x.kind).join(' then ')}. No console transfer.`:'No uploads.',
   p.steps.some(x=>x.kind==='importSlot'&&/^Replace/.test(x.label))?'An occupied slot will be replaced.':'',
   'Your original file and undo history are kept.'].filter((l,i,a)=>l!==''||a[i-1]!=='').join('\n');
 }
 const slotMember=(s,slot)=>engine.get(s.id).summary.saves.find(x=>x.slot===slot)?.member;

 async function execute(p){
  let s=engine.get(p.targetId);const log=[];
  for(;p.next<p.steps.length;p.next++){
   const st=p.steps[p.next];s=engine.get(p.targetId);
   if(engine.busy(s))throw Error('This file is still processing a GarlicSaves job');
   if(st.kind==='decrypt'||st.kind==='encrypt'||st.kind==='resign'){
    if(!keys.garlic())throw Error('Add your GarlicSaves API key in Settings first');
    const v=await engine.submit(s.id,st.kind,st.kind==='decrypt'?null:st.account,keys.garlic());
    p.waiting={jobId:engine.get(s.id).jobs.at(-1).id,kind:st.kind};p.next++;p.done.push(st.label+' — submitted');
    return {status:'waiting',session:v,planId:p.planId,text:`${st.kind==='decrypt'?'Decrypting':st.kind==='encrypt'?'Encrypting':'Resigning'} with GarlicSaves… I’ll carry on automatically when it finishes.`};
   }
   const member=p.member||(p.targetSlot!=null?slotMember(s,p.targetSlot):null);
   if(st.kind==='importSlot'){
    const donor=engine.get(st.donorId),row=donor.summary.saves.find(x=>x.member===st.donorMember);
    if(!row||row.sha256!==st.donorHash||donor.revision!==st.donorRevision)throw Error('The donor save changed; ask again');
    await engine.importSlot(s.id,st.donorId,st.donorMember,{replaceConfirmed:/^Replace/.test(st.label),revision:s.revision,donorRevision:donor.revision});
    p.member=slotMember(s,p.targetSlot);if(!p.member)throw Error('Imported slot not found afterwards; stopped');
   }else{
    const m2=st.member||member;if(!m2)throw Error('No save slot selected for this edit');
    if(st.kind==='money')await engine.money(s.id,m2,{bank:st.bank,cash:st.cash,revision:s.revision});
    else if(st.kind==='cars')await engine.cars(s.id,m2,{revision:s.revision,kind:'add',names:st.names,keys:st.keys||[]});
    else if(st.kind==='fog')await engine.fog(s.id,m2,s.revision);
    else if(st.kind==='vitals')await engine.vitals(s.id,m2,s.revision);
    else if(st.kind==='guns')await engine.guns(s.id,m2,s.revision);
    else throw Error('Unknown plan step');
   }
   p.done.push(st.label);log.push('✓ '+st.label);
  }
  plans.delete(p.planId);
  return {status:'done',session:engine.view(engine.get(p.targetId)),text:log.join('\n')+'\nDone. Save a copy from Finish.'};
 }

 async function run(planId){
  const p=plans.get(planId);if(!p)throw Error('That plan expired; ask again');
  const s=engine.get(p.targetId);if(s.revision!==p.revision)throw Error('The save changed since this plan was made; ask again');
  if(!await confirm('Run this plan?',describe(p,s)))return null;
  try{return await execute(p);}catch(e){plans.delete(planId);return {status:'stopped',session:engine.view(engine.get(p.targetId)),text:`Stopped at “${p.steps[p.next]?.label}”: ${e.message}${p.done.length?'\nAlready done: '+p.done.join('; ')+'. Use Undo to reverse edits.':''}`};}
 }

 // Called by the window after a job of this plan finishes.
 async function resume(planId,q={}){
  const p=plans.get(planId);if(!p||!p.waiting)return {status:'none'};
  const s=engine.get(p.targetId),j=s.jobs.find(x=>x.id===p.waiting.jobId);
  if(!j)throw Error('Plan job not found');
  if(j.status==='failed'||j.status==='rejected'){plans.delete(planId);return {status:'stopped',session:engine.view(s),text:`GarlicSaves ${p.waiting.kind} failed. Nothing further was done. Check Finish.`};}
  if(!j.output)return {status:'waiting'};
  const kind=p.waiting.kind;p.waiting=null;
  if(kind!=='decrypt'||p.next>=p.steps.length){plans.delete(planId);return {status:'done',session:engine.view(s),final:kind!=='decrypt',text:kind==='decrypt'?'Decrypted.':`${kind==='encrypt'?'Encrypted':'Resigned'} for ${p.steps.at(-1).accountName||p.steps.at(-1).account}. Save a copy now — it goes to C:\\TwistIt\\Uploads by default.`}; }
  // After decrypting, re-plan against the decoded save; continue only if the edits are unchanged.
  const ctx=await context(s,q.member||null,q.donorId);ctx.question=p.question;const r=P.resolve(p.intent,ctx);r.intent=p.intent;
  if(!r.plan){plans.delete(planId);followups.set(s.id,{question:p.question,intent:p.intent});return {status:'question',session:engine.view(s),text:'Decrypted. '+r.text};}
  const remaining=p.steps.slice(p.next);
  if(!P.sameEdits(remaining,r.plan.steps)){plans.delete(planId);keep(s.id,p.question,r);return {status:'replan',session:engine.view(s),text:'Decrypted. The save looks different than expected, so please review the updated plan:\n'+r.text,plan:r.plan};}
  Object.assign(p,{steps:r.plan.steps,next:0,member:r.plan.member,targetSlot:r.plan.targetSlot,revision:engine.get(s.id).revision});
  try{return await execute(p);}catch(e){plans.delete(planId);return {status:'stopped',session:engine.view(engine.get(p.targetId)),text:`Stopped at “${p.steps[p.next]?.label}”: ${e.message}. Use Undo to reverse edits.`};}
 }
 return {ask,run,resume,followups,plans};
}
module.exports={createPlanner};
