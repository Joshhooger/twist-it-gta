'use strict';
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const {resolveUserMetadata}=require('../app/console-user-metadata.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'twist-players-')),host='AABBCCDDEEFF',other='112233445566';
const resolve=(_,p)=>path.join(p,'Transfer-Metadata','metadata.db');
function file(p){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,'{}');return p;}
const modern=file(path.join(root,'Transfer-Metadata',host,'manifest.json'));
assert.equal(resolveUserMetadata(root,host.toLowerCase(),resolve),modern);
assert.equal(resolveUserMetadata(path.dirname(modern),host,resolve),modern);
assert.equal(resolveUserMetadata(path.join(root,'Transfer-Metadata'),host,resolve),modern);
assert.throws(()=>resolveUserMetadata(path.join(root,other),host,resolve),/different console/);
assert.throws(()=>resolveUserMetadata(root,other,resolve),/No saved players/);
const legacy=file(path.join(root,other,'Transfer-Metadata','metadata.db'));
assert.equal(resolveUserMetadata(root,other,resolve),legacy);
assert.throws(()=>resolveUserMetadata(root,'../bad',resolve),/valid/);
console.log('Player metadata path tests passed: current manifest, legacy SQLite, scoped console roots, wrong-console and missing-profile refusal.');
