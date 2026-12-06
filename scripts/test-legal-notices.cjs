'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const line='Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)';
assert.equal(read('LICENSE'),read('reference-data/hash-names/licences/Save-Garage-GPL-3.0.txt'));
assert.equal(read('NOTICE'),read('reference-data/hash-names/licences/Save-Garage-NOTICE.txt'));
assert.equal(read('LICENSE'),read('app/legal/GPL-3.0.txt'));assert.equal(read('NOTICE'),read('app/legal/Save-Garage-NOTICE.txt'));
assert(read('README.md').includes('Built with information and code from [Save Garage]'));assert(!read('README.md').includes('for the explicitly attributed reference facts in reference-data only'));
assert(read('app/legal-notices-ui.js').includes('Includes Save Garage code and tables, with modifications.'));
const legal=require('../app/legal-notices.cjs').legalTexts();assert(legal.notice.includes(line)&&legal.license.includes('GNU GENERAL PUBLIC LICENSE'));
for(const name of ['package.json','app/package.json'])assert.equal(JSON.parse(read(name)).license,'GPL-3.0-only');
for(const script of ['scripts/build-protected.cjs','scripts/build-linux.cjs'])assert(read(script).includes('stageDistributionLegal(ROOT,'));
if(process.argv[2]){
 const dest=path.resolve(process.argv[2]),info=JSON.parse(fs.readFileSync(path.join(dest,'SOURCE.json'))),zip=fs.readFileSync(path.join(dest,info.archive));
 assert.equal(crypto.createHash('sha256').update(zip).digest('hex'),info.sha256);assert.equal(fs.readFileSync(path.join(dest,'NOTICE.txt'),'utf8'),read('NOTICE'));
 const prior=process.resourcesPath;process.resourcesPath=path.join(dest,'resources');
 try{const file=path.join(root,'build','legal-source-copy-'+Date.now()+'.zip');const r=require('../app/legal-notices.cjs').saveSource(file);assert.equal(r.commit,info.commit);assert.equal(r.sha256,info.sha256);assert.throws(()=>require('../app/legal-notices.cjs').saveSource(file),/EEXIST/);assert.equal(fs.readFileSync(file).compare(zip),0);}
 finally{if(prior===undefined)delete process.resourcesPath;else process.resourcesPath=prior;}
}
console.log(JSON.stringify({licenseVerbatim:true,noticeVerbatim:true,readmeCorrected:true,appTextsAvailable:true,packagingHooks:true,...(process.argv[2]?{bundledSourceHashVerified:true,sourceExportVerified:true,existingFilesProtected:true}:{})}));
