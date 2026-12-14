'use strict';
// Display-only lookups. This module never generates compatibility or save bytes.
const lib=require('./verified-hash-names.json');
function token(value,prefixes=[]){
 if(typeof value!=='number'&&typeof value!=='string')return '';
 const n=typeof value==='string'&&/^[0-9a-f]{8}$/i.test(value)?parseInt(value,16):Number(value);
 if(!Number.isInteger(n)||n<0||n>0xffffffff)return '';
 const key=String(n),row=lib.collisions[key];
 if(row&&row.resolution!=='use-skiller')return '';
 const names=(row?.names||lib.names[key]||[]).filter(n=>!prefixes.length||prefixes.some(p=>n.startsWith(p)));
 return names.length===1?names[0]:'';
}
function partLabel(value){
 const n=token(value,['vehiclemod_','cmn_','veh_','rim_','respray_','tyre_','lightmod_']);if(!n)return '';
 const words={cmn:'',cmm:'',vehiclemod:'',statmod:'',lightmod:'lights',respray:'paint',stwheel:'steering wheel',ext:'exterior',int:'interior',offr:'off-road',rt:'right',lt:'left',f:'front',r:'rear',eng:'engine',sus:'suspension',mf:'metallic finish'};
 const text=n.split('_').map(w=>words[w]??w).filter(Boolean).join(' ');return text.charAt(0).toUpperCase()+text.slice(1);
}
function enrichOptions(data,area){
 if(area!=='cars'||!data?.catalogue)return data;
 const cat=data.catalogue;cat.names={...cat.names};
 for(const slots of Object.values(cat.models||{}))for(const slot of slots)for(const id of slot.options||[])if(!cat.names[id]){const label=partLabel(id);if(label)cat.names[id]=label;}
 return data;
}
module.exports={token,partLabel,enrichOptions};
