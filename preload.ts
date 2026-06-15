import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveConfig: (newConfig: any) => ipcRenderer.send('save-config', newConfig),
  enviarPrompt: (texto: string) => ipcRenderer.send('enviar-prompt', texto),
  copiarTexto: (texto: string) => ipcRenderer.send('copiar-portapapeles', texto),
  setDimensiones: (w: number, h: number) => ipcRenderer.send('set-size', { w, h }),
  startDrag: () => ipcRenderer.send('start-drag'),
  stopDrag: () => ipcRenderer.send('stop-drag'),
  
  onSnapComplete: (callback: (edge: string) => void) => 
    ipcRenderer.on('snap-complete', (_event, value) => callback(value)),
  onUsuarioMensaje: (callback: (texto: string) => void) => 
    ipcRenderer.on('usuario-mensaje', (_event, value) => callback(value)),
  onAgenteToken: (callback: (token: string) => void) => 
    ipcRenderer.on('agente-token', (_event, value) => callback(value)),
  onAgenteFin: (callback: () => void) => 
    ipcRenderer.on('agente-fin', (_event) => callback())
});