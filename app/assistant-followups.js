// Keep clarification and donor import in the Assistant instead of sending users hunting.
(()=>{
 const controls=document.createElement('div');controls.id='assistantFollowups';controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:10px 0';
 document.getElementById('messages').after(controls);
 const original=showProposal;
 showProposal=function(r){
  original(r);controls.replaceChildren();const target=activeId,targetMember=member,revision=active()?.revision;
  const check=()=>{if(activeId!==target||active()?.revision!==revision)throw Error('That question belongs to a different version of the save. Ask again for the current file.');};
  const answer=async text=>{const next=await api('ask',{id:target,member:targetMember,text,consent:document.getElementById('onlineConsent').checked,donorId:document.getElementById('slotDonor').value});message('Twist It GTA',next.text);showProposal(next);return next;};
  for(const c of r.carQuestion?.choices||[]){const b=document.createElement('button');b.className='secondary';b.textContent=c.name;b.onclick=()=>act(async()=>{check();message('You',c.name);return answer(c.name);},'Answer ready.');controls.append(b);}
  if(r.needsDonor){const b=document.createElement('button');b.textContent='Open the donor ZIP';b.onclick=()=>act(async()=>{check();const rows=await api('open',{});if(!rows.length)return null;for(const row of rows)sessions.set(row.id,row);choose(target);message('You','Added the donor save. Try again.');return answer('try again');},'Donor opened.');controls.append(b);}
 };
})();
