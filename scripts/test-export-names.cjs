'use strict';
const assert=require('assert'),path=require('path'),fs=require('fs');
const {exportName,exportPath}=require('../app/export-name.cjs');
const session=(name,encrypted,current='working.zip')=>({name,current,summary:{encrypted_containers:encrypted?8:0}});
const cases=[
 ['My save.zip',false,'My save-edited-dec.zip'],
 ['My save.zip',true,'My save-edited-enc.zip'],
 ['Mon été.zip',false,'Mon été-edited-dec.zip'],
 ['My save-edited-enc.zip',false,'My save-edited-dec.zip'],
 ['My save-edited-dec.zip',true,'My save-edited-enc.zip'],
 ['My save-encrypted.zip',false,'My save-edited-dec.zip'],
 ['My save-decrypted-edited.zip',true,'My save-edited-enc.zip'],
 ['My save-READY-1796390169895.zip',false,'My save-edited-dec.zip'],
 ['My save-DECODED-1796390169895.zip',true,'My save-edited-enc.zip'],
 ['My save-enc-edited-dec.zip',true,'My save-edited-enc.zip'],
 ['December trip.zip',false,'December trip-edited-dec.zip'],
 ['Ready-to-go.zip',false,'Ready-to-go-edited-dec.zip'],
 ['Weekend (2).zip',true,'Weekend (2)-edited-enc.zip'],
];
for(const [name,encrypted,expected] of cases)assert.equal(exportName(session(name,encrypted)).filename,expected);
assert.equal(exportName(session('SARC0001',false,'original.sav')).filename,'SARC0001-edited-dec.sav');
// Conversion state, not uploaded filename or the last job, controls the suffix.
const s=session('My save-edited-enc.zip',true);s.jobs=[{operation:'encrypt',status:'done'}];assert.equal(exportName(s).suffix,'edited-enc');s.summary.encrypted_containers=0;assert.equal(exportName(s).suffix,'edited-dec');
const existing=new Set([path.join('exports','My save-edited-dec.zip'),path.join('exports','My save (2)-edited-dec.zip')]);
assert.equal(exportPath('exports',session('My save.zip',false),p=>existing.has(p)).path,path.join('exports','My save (3)-edited-dec.zip'));
const main=fs.readFileSync(path.join(__dirname,'../app/main.cjs'),'utf8');assert(main.includes('suggested=exportPath(loc.exports,s)')&&main.includes('defaultPath:suggested.path'));
const report={filenameCases:cases.length+1,formatFromCurrentSummary:true,staleInputSuffixRemoved:true,collisionNumberBeforeFormatSuffix:true,saveDialogUsesSuggestion:true};
fs.writeFileSync(path.join(__dirname,'../build/export-names-report.json'),JSON.stringify(report,null,2));console.log(report);
