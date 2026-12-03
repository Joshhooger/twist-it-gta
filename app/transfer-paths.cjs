'use strict';
const path=require('path'),crypto=require('crypto');
function transferRoot(userData,base=process.env.LOCALAPPDATA){if(!base)throw Error('Local application data folder is unavailable.');return path.join(base,'TwistIt','t',crypto.createHash('sha256').update(path.resolve(userData).toLowerCase()).digest('hex').slice(0,12));}
module.exports={transferRoot};
