// Mission selection uses decoded header names, never names inferred from a ZIP.
const norm=text=>String(text||'').normalize('NFKD').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const contains=(text,phrase)=>(' '+text+' ').includes(' '+phrase+' ');
function describe(row){return `${row.file.name} — slot ${row.save.slot}: ${row.save.mission}${row.save.saved_at?' — '+new Date(row.save.saved_at).toLocaleString():''}`;}
function missionPlan(question,base,files,selectedDonorId){
 const text=norm(question);
 const importIntent=/\b(import|extract|copy|bring|take|move)\b/.test(text)||/\b(add|put)\b/.test(text)&&/\b(slot|mission|save|file|folder)\b/.test(text);
 if(!importIntent)return null;
 const donors=files.filter(f=>f.id!==base.id),explicit=donors.filter(f=>contains(text,norm(f.name.replace(/\.(zip|txt|sav|jsav)$/i,''))));
 let pool=explicit.length===1?explicit:donors;
 const all=pool.flatMap(file=>file.summary.saves.filter(save=>save.slot!==null&&!save.error&&save.mission).map(save=>({file,save})));
 let matches=all.filter(r=>contains(text,norm(r.save.mission))||contains(text,norm(r.save.mission).replace(/^the /,'')));
 // A request with no mission can use the selected donor only after normal UI review.
 if(!matches.length){
  const encrypted=pool.filter(f=>f.summary.encrypted_containers);
  if(encrypted.length&&(explicit.length===1||donors.length===1)){
   const ids=[...(base.summary.encrypted_containers?[base.id]:[]),...encrypted.map(f=>f.id)];
   return {text:'Mission names are inside the encrypted save. Decrypt '+ids.map(id=>files.find(f=>f.id===id)?.name).join(' and ')+', then I’ll match the mission from its save header.',plan:{kind:'prepareMissionImport',decryptIds:[...new Set(ids)],request:question,targetId:base.id,label:'Decrypt files and find the requested mission'}};
  }
  if(/\b(mission|titled|called|slam dunk)\b/.test(text))return {text:'No decoded donor slot matches that mission. Open/decrypt the donor ZIP first. I will not use its filename as proof of the mission.'};
  return null;
 }
 const slot=text.match(/\bslot\s+(\d{1,2})\b/);if(slot)matches=matches.filter(r=>r.save.slot===Number(slot[1]));
 const time=question.match(/\b(\d{1,2}):(\d{2})\b/);if(time)matches=matches.filter(r=>{if(!r.save.saved_at)return false;const d=new Date(r.save.saved_at);return d.getHours()===Number(time[1])&&d.getMinutes()===Number(time[2]);});
 if(matches.length>1)return {text:'I found more than one matching save. Specify the file and slot so I don’t pick the wrong copy:\n'+matches.map(describe).join('\n'),choices:matches.map(r=>({fileId:r.file.id,member:r.save.member,slot:r.save.slot,mission:r.save.mission,saved_at:r.save.saved_at}))};
 if(!matches.length)return {text:'That mission exists, but none matches the requested slot/time.'};
 const {file,save}=matches[0];
 if(base.summary.encrypted_containers)return {text:'Found '+describe(matches[0])+'. Decrypt the base package before combining them.',plan:{kind:'prepareMissionImport',decryptIds:[base.id],request:question,targetId:base.id,label:'Decrypt the base package, then import '+save.mission}};
 const occupied=base.summary.saves.find(s=>s.slot===save.slot);
 const plan={kind:'importSlot',label:`${occupied?'Replace':'Add'} slot ${save.slot}: ${save.mission}`,targetId:base.id,revision:base.revision,donorId:file.id,donorRevision:file.revision,donorMember:save.member,mission:save.mission,donorHash:save.sha256};
 return {text:`Found ${describe(matches[0])}.\nDestination: ${base.name}.\n${occupied?'Slot '+save.slot+' is occupied; replacement requires your approval.':'Other existing slots will stay unchanged.'}\nThe donor’s saved money is retained. A new output copy is saved through Finish.`,plan};
}
module.exports={missionPlan,norm};
