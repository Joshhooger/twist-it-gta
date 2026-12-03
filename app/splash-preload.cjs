const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('startup',{
 onProgress:callback=>ipcRenderer.on('startup:progress',(_event,value)=>callback(value)),
 website:()=>ipcRenderer.invoke('startup:website'),close:()=>ipcRenderer.invoke('startup:close'),
});
