function sfo(bytes){
 const out={};if(bytes.length<20||bytes.readUInt32LE(0)!==0x46535000)return out;
 const keys=bytes.readUInt32LE(8),data=bytes.readUInt32LE(12),count=bytes.readUInt32LE(16);if(count>512||20+count*16>bytes.length)throw Error('Invalid PlayStation metadata.');
 for(let n=0;n<count;n++){const p=20+n*16,k=keys+bytes.readUInt16LE(p),format=bytes.readUInt16LE(p+2),len=bytes.readUInt32LE(p+4),at=data+bytes.readUInt32LE(p+12);if(k>=bytes.length||at+len>bytes.length)throw Error('Truncated PlayStation metadata.');const stop=bytes.indexOf(0,k);if(stop<k||stop-k>128)throw Error('Invalid metadata key.');const key=bytes.toString('ascii',k,stop),v=bytes.subarray(at,at+len);
  if(key==='ACCOUNT_ID'&&len===8)out.account=v.readBigUInt64LE().toString(16).padStart(16,'0');
  else if(format===0x204)out[key]=v.toString('utf8').replace(/\0+$/,'');else if(format===0x404&&len===4)out[key]=v.readUInt32LE();
 }return out;
}
function account(value){if(typeof value!=='string'||!/^[0-9a-f]{16}$/i.test(value)||/^0+$/.test(value))throw Error('Enter the customer’s 16-character hexadecimal PSN account ID.');return value.toLowerCase();}
function identify(entries){
 const accounts=new Set(),titles=new Set(),platforms=new Set(),evidence=[],issues=[];let meta={},chives;
 for(const f of entries){const m=f.name.match(/(?:^|\/)SAVEDATA\/([0-9a-f]{16})(?:\/|$)/i);if(m){accounts.add(m[1].toLowerCase());evidence.push('PS4 account folder');platforms.add('ps4');}
  for(const t of f.name.matchAll(/(?:^|\/)((?:CUSA|PPSA)\d{5})(?=\/|$)/g))titles.add(t[1]);
  if(/(?:^|\/)param.sfo$/i.test(f.name)){try{const v=sfo(f.data);if(v.account){accounts.add(v.account);evidence.push('PlayStation metadata');}for(const key of ['TITLE_ID','SAVEDATA_DIRECTORY'])if(v[key])meta[key]=v[key];if(/^(CUSA|PPSA)\d{5}$/.test(v.TITLE_ID||''))titles.add(v.TITLE_ID);}catch(e){issues.push(e.message);}}
  if(/(?:^|\/)chives.json$/i.test(f.name)){try{chives=JSON.parse(f.data.toString('utf8'));if(['PS4','PS5'].includes(chives.platform))platforms.add(chives.platform.toLowerCase());if(/^(CUSA|PPSA)\d{5}$/.test(chives.title_id))titles.add(chives.title_id);}catch{issues.push('Container manifest could not be read.');}}
 }
 const inner=entries.filter(f=>/save_(?:main|coop|ft)_\d+\.sav$/i.test(f.name)),pairs=entries.filter(f=>f.name.toLowerCase().endsWith('.bin')&&entries.some(x=>x.name===f.name.slice(0,-4))),images=entries.filter(f=>/(?:^|\/)(?:sdimg_)?DATA$/i.test(f.name)&&f.data.length>4096);
 for(const t of titles)platforms.add(t.startsWith('PPSA')?'ps5':'ps4');
 const layer=inner.length?'decrypted':pairs.length?'encrypted-ps4':images.some(f=>f.data[0]===2)?'encrypted-ps5':entries.some(f=>/sce_sys\/param.sfo$/i.test(f.name))?'decrypted':'unknown';
 if(layer==='encrypted-ps4')platforms.add('ps4');if(layer==='encrypted-ps5')platforms.add('ps5');
 if(accounts.size>1)issues.push('More than one original account found. Split this into separate customer jobs.');if(titles.size>1)issues.push('More than one title found. Split this into separate game jobs.');if(platforms.size>1)issues.push('Conflicting platform evidence.');if(inner.length&&pairs.length)issues.push('Encrypted and decrypted saves are mixed.');
 const game=inner.some(f=>/save_ft_/.test(f.name))?'beast':inner.length?'dl2':titles.has('PPSA24002')?'beast':titles.has('CUSA12584')?'dl2':titles.has('CUSA00078')?'dl1':'unknown';
 return {game,platform:platforms.size===1?[...platforms][0]:'unknown',title:titles.size===1?[...titles][0]:null,account:accounts.size===1?[...accounts][0]:null,layer,region:'Title variant: '+([...titles].join(', ')||'not yet identified'),evidence:[...new Set(evidence)],issues,metadata:meta};
}
module.exports={sfo,account,identify};
