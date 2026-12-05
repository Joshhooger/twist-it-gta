'use strict';
const fs=require('fs'),path=require('path');
// Never substitute a different console or an unscoped global library database.
function resolveUserMetadata(output,hostId,resolveMetadata){
 if(!/^[0-9a-f]{12}$/i.test(hostId))throw Error('Choose a valid discovered console.');
 const host=hostId.toUpperCase(),input=path.resolve(output),base=path.basename(input);
 let library=input,legacy;
 if(/^[0-9a-f]{12}$/i.test(base)){
  if(base.toUpperCase()!==host)throw Error('GarlicTransfer is configured for a different console. Select its library root in GarlicTransfer.');
  legacy=input;library=path.basename(path.dirname(input))==='Transfer-Metadata'?path.dirname(path.dirname(input)):path.dirname(input);
 }else if(base==='Transfer-Metadata'){library=path.dirname(input);}
 const modern=path.join(library,'Transfer-Metadata',host,'manifest.json');
 const candidates=[modern,resolveMetadata('',legacy||path.join(library,host))];
 for(const candidate of [...new Set(candidates)]){
  try{if(fs.lstatSync(candidate).isSymbolicLink())throw Error('Console metadata links are not supported.');if(fs.statSync(candidate).isFile())return candidate;}
  catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))throw e;}
 }
 throw Error('No saved players were found for this PS5. Browse its save list in GarlicTransfer once, close GarlicTransfer, then click Refresh players here.');
}
module.exports={resolveUserMetadata};
