// Whole-container ZIP handling. Never extract user paths onto the filesystem.
const zlib=require('node:zlib'),{crc32}=require('./core.cjs');
const LIMIT=512*1024*1024;
function safeName(name){
 name=name.replaceAll('\\','/');
 if(!name||name.length>1024||name.startsWith('/')||/[:\x00-\x1f]/.test(name)||name.split('/').some(p=>p==='..'||p==='.'||(!p&&p!==name.split('/').at(-1))||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)))throw Error('This archive contains an unsafe filename.');
 return name;
}
function unpack(bytes){
 if(bytes.length>LIMIT)throw Error('Choose a ZIP smaller than 512 MB.');
 let e=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50&&i+22+bytes.readUInt16LE(i+20)===bytes.length){e=i;break;}
 if(e<0)throw Error('This ZIP is incomplete or unsupported.');
 const count=bytes.readUInt16LE(e+10),dir=bytes.readUInt32LE(e+16),length=bytes.readUInt32LE(e+12);
 if(bytes.readUInt16LE(e+4)||bytes.readUInt16LE(e+6)||bytes.readUInt16LE(e+8)!==count||count===65535||count>10000||dir+length!==e)throw Error('Split, ZIP64 or oversized archives are not supported.');
 const entries=[];let p=dir,total=0;const names=new Set();
 for(let n=0;n<count;n++){
  if(p+46>e||bytes.readUInt32LE(p)!==0x02014b50)throw Error('Invalid ZIP directory.');
  const flags=bytes.readUInt16LE(p+8),method=bytes.readUInt16LE(p+10),crc=bytes.readUInt32LE(p+16),size=bytes.readUInt32LE(p+24),packed=bytes.readUInt32LE(p+20),nl=bytes.readUInt16LE(p+28),xl=bytes.readUInt16LE(p+30),cl=bytes.readUInt16LE(p+32),at=bytes.readUInt32LE(p+42),attr=bytes.readUInt32LE(p+38);
  if(p+46+nl+xl+cl>e||flags&1||!([0,8].includes(method))||((attr>>>16)&0xf000)===0xa000)throw Error('Encrypted, linked or unsupported ZIP entries cannot be opened.');
  const name=safeName(bytes.toString('utf8',p+46,p+46+nl));p+=46+nl+xl+cl;
  if(names.has(name.toLowerCase()))throw Error('This ZIP has duplicate filenames.');names.add(name.toLowerCase());
  total+=size;if(total>LIMIT||size>256*1024*1024||at+30>dir||bytes.readUInt32LE(at)!==0x04034b50)throw Error('Archive expands beyond safe limits or has invalid data.');
  const ln=bytes.readUInt16LE(at+26),start=at+30+ln+bytes.readUInt16LE(at+28);
  if(start+packed>dir||bytes.toString('utf8',at+30,at+30+ln).replaceAll('\\','/')!==name||bytes.readUInt16LE(at+8)!==method)throw Error('ZIP entry headers do not match.');
  const compressed=bytes.subarray(start,start+packed),data=method===0?Buffer.from(compressed):zlib.inflateRawSync(compressed,{maxOutputLength:Math.max(1,size)});
  if(data.length!==size||crc32(data)!==crc)throw Error('ZIP data failed its integrity check.');
  if(!name.endsWith('/'))entries.push({name,data});
 }
 if(p!==e)throw Error('Invalid ZIP directory length.');
 const fileNames=new Set(entries.map(x=>x.name.toLowerCase()));for(const f of entries){const parts=f.name.toLowerCase().split('/');parts.pop();while(parts.length){if(fileNames.has(parts.join('/')))throw Error('A ZIP file conflicts with a folder path.');parts.pop();}}
 return entries;
}
function pack(entries){
 const local=[],central=[],seen=new Set();let offset=0,total=0;
 for(const f of entries){const name=Buffer.from(safeName(f.name));if(seen.has(f.name.toLowerCase()))throw Error('Duplicate output filename.');seen.add(f.name.toLowerCase());total+=f.data.length;if(total>LIMIT||entries.length>10000)throw Error('Output is too large.');
  const data=zlib.deflateRawSync(f.data),crc=crc32(f.data),h=Buffer.alloc(30),c=Buffer.alloc(46);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(f.data.length,22);h.writeUInt16LE(name.length,26);
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(f.data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);
  local.push(h,name,data);central.push(c,name);offset+=h.length+name.length+data.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...local,directory,end]);
}
module.exports={unpack,pack,safeName,LIMIT};
