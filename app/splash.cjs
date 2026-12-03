'use strict';
const path=require('path');
function startSplash({app,BrowserWindow,ipcMain,screen,shell,minimum=5000}){
 const area=screen.getPrimaryDisplay().workAreaSize;
 const splash=new BrowserWindow({width:Math.min(620,area.width-32),height:Math.min(940,area.height-40),
  frame:false,resizable:false,show:false,backgroundColor:'#160b23',title:'Twist It GTA — loading',
  icon:path.join(__dirname,'assets/icon.png'),webPreferences:{preload:path.join(__dirname,'splash-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 let main=null,shownAt=null,ready=false,renderReady=false,finished=false,timer=null,failed='';
 const stamp={minimum,shownAt:null,readyAt:null,revealedAt:null};
 function finish(){
  if(finished||failed||!ready||!renderReady||shownAt===null||Date.now()-shownAt<minimum||!main||main.isDestroyed())return;
  finished=true;stamp.revealedAt=Date.now();clearInterval(timer);
  if(!splash.isDestroyed())splash.webContents.send('startup:progress',{percent:100,message:'Ready. Twist it!'});
  if(!process.env.TWIST_GTA_TEST_DIR||process.env.TWIST_GTA_VISUAL_TEST==='1'){main.show();main.focus();}
  main.webContents.send('startup:shown',stamp);
  if(!splash.isDestroyed())splash.destroy();
 }
 function tick(){
  if(finished||splash.isDestroyed())return;
  const elapsed=shownAt===null?0:Date.now()-shownAt;
  const percent=Math.min(ready?96:88,Math.max(6,Math.round(elapsed/minimum*88)));
  splash.webContents.send('startup:progress',{percent,message:failed|| (ready?'Ready—getting the twist warmed up…':'Loading your editor and saved workspace…'),failed:!!failed});
  finish();
 }
 splash.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 splash.webContents.on('will-navigate',e=>e.preventDefault());
 splash.once('show',()=>{shownAt=Date.now();stamp.shownAt=shownAt;tick();timer=setInterval(tick,80);});
 splash.once('ready-to-show',()=>splash.show());
 const allowed=event=>!splash.isDestroyed()&&event.sender===splash.webContents&&event.senderFrame===splash.webContents.mainFrame;
 ipcMain.handle('startup:website',event=>{if(allowed(event))return shell.openExternal('https://www.garlictransfer.com');});
 ipcMain.handle('startup:close',event=>{if(allowed(event))app.quit();});
 app.once('before-quit',()=>{clearInterval(timer);if(!splash.isDestroyed())splash.destroy();});
 splash.loadFile(path.join(__dirname,'splash.html'));
 return {
  attach(window){main=window;window.once('ready-to-show',()=>{renderReady=true;tick();});window.webContents.on('did-fail-load',(_event,code,description,_url,isMainFrame)=>{if(isMainFrame!==false){failed='The editor could not load. Close the app and try again. '+description;tick();}});window.webContents.on('render-process-gone',()=>{failed='The editor stopped while loading. Close the app and try again.';tick();});},
  ready(){if(!ready){ready=true;stamp.readyAt=Date.now();}tick();return {ready:true,minimum};},
  fail(message){failed='Could not finish loading: '+String(message).slice(0,220);tick();},
  status(){return {...stamp,ready,renderReady,finished,failed,mainVisible:!!main&&!main.isDestroyed()&&main.isVisible(),splashVisible:!splash.isDestroyed()&&splash.isVisible()};},
 };
}
module.exports={startSplash};
