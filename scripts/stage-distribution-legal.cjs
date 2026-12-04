'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
function stageDistributionLegal(root,dest){
 const provenance=path.join(root,'SOURCE-PROVENANCE.json');if(!fs.existsSync(provenance)||JSON.parse(fs.readFileSync(provenance,'utf8')).freshHistory!==true)throw Error('Build source packages from the privacy-reviewed public checkout, never a private development repository');
 const dirty=cp.execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim();if(dirty)throw Error('Commit source changes before packaging corresponding source');
 const commit=cp.execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 for(const [from,to] of [['LICENSE','LICENSE.txt'],['NOTICE','NOTICE.txt'],['THIRD_PARTY_NOTICES.md','THIRD_PARTY_NOTICES.md']])fs.copyFileSync(path.join(root,from),path.join(dest,to));
 const archive=path.join(dest,'Corresponding-Source.zip');cp.execFileSync('git',['archive','--format=zip','--output',archive,commit],{cwd:root});
 const info={repository:'https://github.com/Joshhooger/twist-it-gta',commit,archive:'Corresponding-Source.zip',sha256:crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex'),license:'GPL-3.0-only; applicable Save Garage NOTICE terms retained'};
 fs.writeFileSync(path.join(dest,'SOURCE.json'),JSON.stringify(info,null,2));return info;
}
module.exports={stageDistributionLegal};
