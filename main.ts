import { app, BrowserWindow, ipcMain, screen, clipboard } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

app.disableHardwareAcceleration();

let win: BrowserWindow | null = null;
const configPath = path.join(app.getPath('userData'), 'config.json');

// Cargar o crear archivo de configuración persistente
function loadConfig() {
  if (!fs.existsSync(configPath)) {
    const defaultConfig = {
      theme: 'mirror',
      opacity: 0.65,
      sleepTime: 5000,
      circleColor: '#ffffff'
    };
    fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2));
    return defaultConfig;
  }
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch (e) {
    return { theme: 'mirror', opacity: 0.65, sleepTime: 5000, circleColor: '#ffffff' };
  }
}

function createOverlay() {
  win = new BrowserWindow({
    width: 398,   // Tamaño inicial visible y cómodo
    height: 450,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, '../index.html'));
  
  // Abrir DevTools temporalmente si necesitas depurar errores ocultos de la consola:
  // win.webContents.openDevTools({ mode: 'detach' });

  win.on('closed', () => { win = null; });
}

app.whenReady().then(createOverlay);

// --- 📡 MANEJADORES IPC (Sincronizados con Preload y Renderer) ---

ipcMain.handle('get-config', () => {
  return loadConfig();
});

ipcMain.on('save-config', (event, newConfig) => {
  fs.writeFileSync(configPath, JSON.stringify(newConfig, null, 2));
});

ipcMain.on('set-size', (event, { w, h }) => {
  if (win) {
    win.setSize(Math.round(w), Math.round(h));
  }
});

ipcMain.on('copiar-portapapeles', (event, texto: string) => {
  clipboard.writeText(texto);
});

// --- Manejo del Arrastre del Grip ---
let isDragging = false;
let offset = { x: 0, y: 0 };
let dragInterval: any = null;

ipcMain.on('start-drag', () => {
  if (!win || isDragging) return;
  isDragging = true;
  
  const mousePos = screen.getCursorScreenPoint();
  const winBounds = win.getBounds();
  
  offset = {
    x: mousePos.x - winBounds.x,
    y: mousePos.y - winBounds.y
  };

  dragInterval = setInterval(() => {
    if (!isDragging || !win) {
      clearInterval(dragInterval);
      return;
    }
    const currentMouse = screen.getCursorScreenPoint();
    win.setPosition(currentMouse.x - offset.x, currentMouse.y - offset.y);
  }, 16);
});

ipcMain.on('stop-drag', () => {
  isDragging = false;
  if (dragInterval) clearInterval(dragInterval);
  
  if (!win) return;
  // Imantación limpia a laterales izquierdo/derecho
  const currentPointer = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(currentPointer);
  const { x, y, width, height } = display.workArea;
  const finalBounds = win.getBounds();

  const distLeft = currentPointer.x - x;
  const distRight = (x + width) - currentPointer.x;

  let finalX = finalBounds.x;
  let edgeLocation = 'LEFT';

  if (distLeft < distRight) {
    finalX = x + 16;
    edgeLocation = 'LEFT';
  } else {
    finalX = x + width - finalBounds.width - 16;
    edgeLocation = 'RIGHT';
  }

  let finalY = currentPointer.y - (finalBounds.height / 2);
  if (finalY < y + 16) finalY = y + 16;
  if (finalY + finalBounds.height > y + height - 16) finalY = y + height - finalBounds.height - 16;

  win.setPosition(Math.round(finalX), Math.round(finalY));
  win.webContents.send('snap-complete', edgeLocation);
});

// --- Conexión con Python ---
ipcMain.on('enviar-prompt', async (event, texto) => {
  if (win) win.webContents.send('usuario-mensaje', texto);

  try {
    const response = await fetch('http://localhost:5000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: texto })
    });

    if (!response.ok) throw new Error('Error en la respuesta del agente');

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (reader) {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const jsonData = JSON.parse(line.substring(6));
              if (jsonData.response && win) {
                win.webContents.send('agente-token', jsonData.response);
              }
            } catch (e) {
              // Token parcial incompleto ignorado de forma segura
            }
          }
        }
      }
    }
  } catch (err: any) {
    if (win) win.webContents.send('agente-token', `\n⚠️ Error de conexión: ${err.message}`);
  } finally {
    if (win) win.webContents.send('agente-fin');
  }
});