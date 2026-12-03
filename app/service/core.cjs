const zlib = require('node:zlib');
const crypto = require('node:crypto');
const MAX = 128 * 1024 * 1024;
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const crcTable = Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(b){let c=0xffffffff;for(const v of b)c=crcTable[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function unzip(bytes){
  let e=-1; for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50&&i+22+bytes.readUInt16LE(i+20)===bytes.length){e=i;break;}
  if(e<0)throw Error('This ZIP has no supported directory.');
  if(bytes.readUInt16LE(e+4)||bytes.readUInt16LE(e+6))throw Error('Split ZIP archives are not supported.');
  let p=bytes.readUInt32LE(e+16),count=bytes.readUInt16LE(e+10),total=0; const files=[];
  if(count>10000||count===65535)throw Error('ZIP has too many entries or needs ZIP64.');
  for(let n=0;n<count;n++){
    if(p+46>bytes.length||bytes.readUInt32LE(p)!==0x02014b50)throw Error('Invalid ZIP directory.');
    const flags=bytes.readUInt16LE(p+8),method=bytes.readUInt16LE(p+10),crc=bytes.readUInt32LE(p+16),packed=bytes.readUInt32LE(p+20),size=bytes.readUInt32LE(p+24),nl=bytes.readUInt16LE(p+28),xl=bytes.readUInt16LE(p+30),cl=bytes.readUInt16LE(p+32),at=bytes.readUInt32LE(p+42);
    if(p+46+nl+xl+cl>bytes.length)throw Error('Truncated ZIP directory.');
    const name=bytes.subarray(p+46,p+46+nl).toString('utf8').replaceAll('\\','/'); p+=46+nl+xl+cl;
    if(!/save_(?:main|coop|ft)_\d+\.sav$/i.test(name))continue;
    if(flags&1)throw Error('Password-protected ZIPs are not supported.');
    if(size>MAX||(total+=size)>MAX||at+30>bytes.length||bytes.readUInt32LE(at)!==0x04034b50)throw Error('Invalid or oversized ZIP entry.');
    const start=at+30+bytes.readUInt16LE(at+26)+bytes.readUInt16LE(at+28);
    if(start+packed>bytes.length)throw Error('Truncated ZIP data.');
    const compressed=bytes.subarray(start,start+packed);
    const data=method===0?Buffer.from(compressed):method===8?zlib.inflateRawSync(compressed,{maxOutputLength:MAX}):null;
    if(!data||data.length!==size||crc32(data)!==crc)throw Error('ZIP entry failed its integrity check.');
    files.push({name,data});
  }
  if(!files.length)throw Error('No decrypted save_main_N.sav or save_coop_N.sav files found. Encrypted DATA + DATA.bin pairs must be decrypted first.');
  return files;
}
function category(id){
 if(/^(wpn_|Firearm_|Weapon_)|(?:^|_)WPN_/i.test(id))return 'Weapons';
 if(/^(CraftComponent_|CraftPart_)/i.test(id))return 'Materials';
 if(/^(OutfitPart_|Equipment_|outfitset_|Transmog_)/i.test(id))return 'Gear';
 if(/^(Ammo_|Bullet_|Arrow_)/i.test(id))return 'Ammo';
 if(/^(Medkit_|Potion_|Throwable_|Consumable_|Powerup_)/i.test(id))return 'Consumables';
 if(/^(Token_|Cash_|Valuable_)/i.test(id))return 'Currency & valuables';
 return 'Other items';
}
function parse(data,name,source){
 if(data.length>MAX)throw Error('Save is too large.');
 const compressed=data[0]===0x1f&&data[1]===0x8b;
 const raw=compressed?zlib.gunzipSync(data,{maxOutputLength:MAX}):Buffer.from(data);
 const version=raw.toString('latin1',0,256).match(/EVersion::(?:DLTB_)?Patch[A-Za-z0-9_]+/)?.[0];
 if(!version||raw.readUInt32LE(0)!==0xffffffff)throw Error('This file is not a supported decrypted DL2 or Beast save. Encrypted console containers must be decrypted first.');
 const text=raw.toString('latin1'),records=[];
 const pattern=/([A-Za-z][A-Za-z0-9_]{3,})\x00*SGDs/g;let match;
 while((match=pattern.exec(text))){
   const offset=match.index,capacity=match[0].length-4,id=match[1];
   if(offset<2||raw.readUInt16LE(offset-2)!==capacity||capacity>256)continue;
   if(!/^(wpn_|Firearm_|Weapon_|CraftComponent_|CraftPart_|OutfitPart_|Equipment_|Ammo_|Bullet_|Arrow_|Medkit_|Potion_|Throwable_|Consumable_|Powerup_|Token_|Cash_|Valuable_)/i.test(id))continue;
   records.push({id,offset,capacity,category:category(id)});
 }
 if(!records.length)throw Error('No validated item-name records were found.');
 const groups=new Map();for(const r of records){if(!groups.has(r.id))groups.set(r.id,{id:r.id,category:r.category,records:[]});groups.get(r.id).records.push(r);}
 return {name,source,compressed,version,game:version.includes('DLTB_')?'beast':'dl2',original:Buffer.from(data),raw,sha256:hash(data),items:[...groups.values()].sort((a,b)=>a.id.localeCompare(b.id))};
}
function readInput(bytes,name,source){return /\.zip$/i.test(name)?unzip(bytes).map(f=>parse(f.data,f.name,source)):[parse(bytes,name,source)];}
function compare(base,donor){const b=new Set(base.items.map(x=>x.id));return donor.items.map(i=>({...i,present:b.has(i.id)}));}
module.exports={category,hash,crc32,unzip,parse,readInput,compare};
