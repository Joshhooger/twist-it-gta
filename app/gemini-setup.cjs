'use strict';
const MODEL='gemini-3.5-flash-lite';
const KEY_PAGE='https://aistudio.google.com/apikey';
function normalizeKey(value){
 let key=String(value||'').trim();if((key.startsWith('"')&&key.endsWith('"'))||(key.startsWith("'")&&key.endsWith("'")))key=key.slice(1,-1).trim();
 if(!key)throw Error('The key box is empty. Click it and paste your Gemini API key, then click Test my key.');
 if(key.length<20||key.length>256||!/^[A-Za-z0-9_.-]+$/.test(key))throw Error('Copy the API key itself from Google—not the website address or a code example—then try again.');
 return key;
}
async function testKey(key,{fetchImpl=fetch}={}){
 key=normalizeKey(key);
 let response;
 try{response=await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,{
  method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(15000),
  body:JSON.stringify({contents:[{role:'user',parts:[{text:'Reply with OK.'}]}],generationConfig:{temperature:0,maxOutputTokens:8}}),
 });}catch{return {ok:false,state:'network',message:'Could not reach Google. Check your internet connection and try again. Your previous key was kept; offline Assistant still works.'};}
 if(response.status===429)return {ok:false,state:'quota',message:'Google says this project has reached a usage limit or has no available quota. Check Usage in AI Studio or try later. Creating another key on the same project does not reset its quota. Offline Assistant still works.'};
 if(response.status===401||response.status===403)return {ok:false,state:'permission',message:'Google rejected access. Check that you copied your own current Gemini key and that its project can use the Gemini API. Offline Assistant still works.'};
 if(response.status===400)return {ok:false,state:'invalid',message:'Google rejected the test. Copy a current Gemini API key from AI Studio and check the project setup, then try again.'};
 if(response.status===404)return {ok:false,state:'model',message:'Google could not find the Assistant model for this project. Export a support report; changing keys may not fix it.'};
 if(!response.ok)return {ok:false,state:'service',message:`Google returned an error (${response.status}). Try later or export a support report. Your previous key was kept.`};
 let data;try{data=await response.json();}catch{return {ok:false,state:'response',message:'Google returned an unreadable response. Try again later; your previous key was kept.'};}
 const text=data.candidates?.flatMap(c=>c.content?.parts||[]).map(p=>p.text||'').join('').trim();
 if(!text)return {ok:false,state:'response',message:'Google accepted the request but did not return a test answer. Try again later; your previous key was kept.'};
 return {ok:true,state:'ready',model:MODEL,message:'Connected! Your Gemini key is tested and ready for this app session.'};
}
module.exports={MODEL,KEY_PAGE,normalizeKey,testKey};
