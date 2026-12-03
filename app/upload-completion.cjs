'use strict';
function observe(s,line,expected){
 s.completedFiles=s.completedFiles||0;
 if(/GFP5 file complete/.test(line))s.completedFiles++;
 if(/GFP5 stream error/.test(line))s.streamFailed=true;
 if(/response cmd=0xb3 result=0(?:\s|$)/.test(line))s.finished=true;
 if(/response cmd=0x94 result=0(?:\s|$)/.test(line))s.finalAck=true;
 return /response complete cmd=0x94/.test(line)&&s.finished&&s.finalAck&&!s.streamFailed&&s.completedFiles>=expected&&expected>0;
}
module.exports={observe};
