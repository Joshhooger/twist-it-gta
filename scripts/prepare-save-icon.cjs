'use strict';
// Export image-tool artwork at the original console icon's exact RGB PNG format.
const sharp=require('sharp'),path=require('path');
const input=process.argv[2];if(!input)throw Error('Supply generated artwork path');
const output=path.resolve(__dirname,'../app/assets/save-icon.png');
sharp(input).resize(688,388,{fit:'contain',background:'#180d28',kernel:'lanczos3'}).flatten({background:'#180d28'}).removeAlpha().png({palette:false,compressionLevel:9}).toFile(output).then(info=>console.log(JSON.stringify({output,...info}))).catch(e=>{console.error(e.message);process.exitCode=1;});
