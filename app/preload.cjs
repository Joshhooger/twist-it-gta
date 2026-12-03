const {contextBridge,ipcRenderer,webUtils}=require('electron');
contextBridge.exposeInMainWorld('gta',{run:(op,q)=>ipcRenderer.invoke('gta-v2',op,q),pathOf:file=>webUtils?.getPathForFile?webUtils.getPathForFile(file):file.path,testMode:!!process.env.TWIST_GTA_TEST_DIR});
