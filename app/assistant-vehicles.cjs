'use strict';
const {norm}=require('./mission-plans.cjs');
const clean=s=>norm(s).replace(/^(?:a|an|the) /,'').replace(/\b(?:please|for me|to my save|to the save|into my save)\b/g,'').trim();
function distance(a,b){const row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]!==b[j-1]));prev=old;}}return row[b.length];}
function category(s){const t=norm(s);if(/\bsuvs?\b/.test(t))return 'suv';if(/\b(planes?|jets?|aircraft|airplanes?)\b/.test(t))return 'plane';if(/\b(helicopters?|helis?|choppers?)\b/.test(t))return 'heli';if(/\b(motorcycles?|bikes?)\b/.test(t))return 'bike';if(/\b(boats?|watercraft)\b/.test(t))return 'boat';return null;}
function options(ctx){return ctx.carOptions?.length?ctx.carOptions:(ctx.carNames||[]).map(name=>({name,kind:'native'}));}
function resolveVehicle(query,ctx){
 const q=clean(query),all=options(ctx),exact=all.filter(c=>clean(c.name)===q);
 function unique(rows){const m=new Map();for(const c of rows){const k=clean(c.name);if(!m.has(k)||(m.get(k).kind==='owned'&&c.kind!=='owned'))m.set(k,c);}return [...m.values()];}
 let matches=unique(exact);
 if(!matches.length){const type=category(q),words=q.split(' ').filter(w=>!['suv','suvs','plane','planes','jet','jets','aircraft','airplane','helicopter','heli','chopper','bike','motorcycle','vehicle','car'].includes(w));
  matches=unique(all.filter(c=>(!type||category(c.category||'')===type)&&(words.length||type)&&words.every(w=>clean(c.name).split(' ').includes(w))));
 }
 if(matches.length===1)return {match:matches[0]};
 if(matches.length)return {choices:matches.slice(0,12)};
 const suggestions=unique(all).filter(c=>q.length>=5&&Math.abs(clean(c.name).length-q.length)<=2&&distance(q,clean(c.name))<=2).sort((a,b)=>distance(q,clean(a.name))-distance(q,clean(b.name))).slice(0,5);
 return {choices:suggestions,suggested:!!suggestions.length};
}
function requestedVehicles(question){
 const result=[];let continuing=false;
 for(const clause of question.split(/\s*[,;]\s*|\s+\b(?:and then|and|then|also|plus)\b\s+/i)){
  const match=clause.match(/\b(?:add|spawn|give\s+(?:me|him|her|them)|get\s+me|bring\s+me|put)\s+(.+)$/i);
  let target=match?.[1]||(continuing&&!/^\s*(send|encrypt|decrypt|resign|max|clear|remove|fill|copy|import|take|give|make)\b/i.test(clause)?clause:null);continuing=false;if(!target)continue;
  target=target.replace(/\s+(?:with|for|into|in my|to my)\b.*$/i,'').replace(/\bplease\b/gi,'').trim();
  if(/\b(save|slot|mission|file|money|cash|bank|million|billion|thousand|\w*guns?|weapons?|ammo|rifles?|pistols?|smgs?|grenades?|knife|bat|fog|health|armou?r|encrypt|decrypt|resign)\b/i.test(target)||/^\$?\d[\d,.]*\s*[mkb]?$/i.test(target))continue;
  target=clean(target);if(target&&target.length<100){result.push(target);continuing=true;}
 }
 return [...new Set(result)];
}
function resolveCars(requests,ctx,encrypted=false){
 const names=[],keys=[],notes=[],questions=[];let carQuestion=null;
 for(const query of requests){
  if(encrypted){names.push(query);continue;}
  if(ctx.carLookupError){questions.push('I could not read the vehicle catalog for this slot: '+ctx.carLookupError+'. Nothing in your request has been applied.');continue;}
  const r=resolveVehicle(query,ctx);
  if(!r.match){const choices=r.choices||[];const text=choices.length?`${r.suggested?'Did you mean':'Which one did you mean by'} “${query}”? ${choices.map((c,i)=>`${i+1}. ${c.name}${c.category?' ('+c.category+')':''}`).join('; ')}. Reply with a name or number.`:`I couldn't match “${query}” to a supported vehicle. Tell me the model or variant; I have not dropped it from your request.`;
   questions.push(text);if(!carQuestion)carQuestion={query,choices};continue;
  }
  const c=r.match;
  if(c.kind==='owned'){questions.push(`${c.name} is in the save, but no supported build is available for another copy.`);continue;}
  if(c.blocked){questions.push(`${c.name} is recognized, but cannot be added here: ${c.blocked}`);continue;}
  if(c.kind==='street')keys.push(c.key);else names.push(c.name);
 }
 return {names:[...new Set(names)],keys:[...new Set(keys)],notes,questions,carQuestion};
}
module.exports={resolveVehicle,requestedVehicles,resolveCars};
