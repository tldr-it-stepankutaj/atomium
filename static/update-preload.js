// Preload of the update window: the page can only receive the update state and send a few actions.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('updater', {
  onState: callback => ipcRenderer.on('update-window:state', (event, state) => callback(state)),
  action: name => ipcRenderer.send('update-window:action', name)
});
