interface Window {
  electronAPI?: {
    getConfig: () => Promise<any>;
    saveConfig: (cfg: any) => void;
    enviarPrompt: (texto: string) => void;
    copiarTexto: (texto: string) => void;
    setDimensiones: (w: number, h: number) => void;
    startDrag: () => void;
    stopDrag: () => void;
    onSnapComplete: (callback: (edge: string) => void) => void;
    onUsuarioMensaje: (callback: (texto: string) => void) => void;
    onAgenteToken: (callback: (token: string) => void) => void;
    onAgenteFin: (callback: () => void) => void;
  }
}

let config: any = {
    theme: 'mirror',
    opacity: 0.65,
    sleepTime: 5000,
    circleColor: '#ffffff'
};

let inactivityTimer: any;
let isPanelOpen = true; 
let ultimaRespuestaAgente = "";

const body = document.body;
const grip = document.getElementById('grip') as HTMLDivElement;
const chatInput = document.getElementById('chat-input') as HTMLInputElement;
const sendBtn = document.getElementById('send-btn') as HTMLButtonElement;
const btnCopy = document.getElementById('btn-copy') as HTMLButtonElement;
const contentArea = document.getElementById('content-area') as HTMLDivElement;
const messagesContainer = document.getElementById('messages') as HTMLDivElement;

const btnChat = document.getElementById('btn-chat') as HTMLButtonElement;
const btnFolder = document.getElementById('btn-folder') as HTMLButtonElement;
const btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;

async function init() {
    if (window.electronAPI && typeof window.electronAPI.getConfig === 'function') {
        config = await window.electronAPI.getConfig();
    }
    applyLoadedConfig();
    setupConfigUI();
    resetInactivityTimer();
}

function applyLoadedConfig() {
    body.className = `theme-${config.theme}`;
    document.documentElement.style.setProperty('--sleep-border', config.circleColor);
    document.documentElement.style.setProperty('--sleep-opacity', config.opacity.toString());
}

function setupConfigUI() {
    document.querySelectorAll('#control-theme .segment-btn').forEach(btn => {
        btn.classList.toggle('selected', btn.getAttribute('data-theme') === config.theme);
    });
    document.querySelectorAll('#control-opacity .segment-btn').forEach(btn => {
        btn.classList.toggle('selected', parseFloat(btn.getAttribute('data-val') || '0.65') === config.opacity);
    });
    document.querySelectorAll('.color-dot').forEach(dot => {
        dot.classList.toggle('selected', dot.getAttribute('data-color') === config.circleColor);
    });
}

function resetInactivityTimer() {
    if (chatInput && (document.activeElement === chatInput || chatInput.value.trim().length > 0)) {
        body.classList.remove('is-sleeping');
        return;
    }

    clearTimeout(inactivityTimer);
    body.classList.remove('is-sleeping');

    inactivityTimer = setTimeout(() => {
        if (!isPanelOpen) {
            body.classList.add('is-sleeping');
            if (window.electronAPI) window.electronAPI.setDimensiones(74, 74);
        }
    }, config.sleepTime || 5000);
}

// Actividad del usuario
body.addEventListener('mouseenter', () => {
    if (body.classList.contains('is-sleeping')) {
        body.classList.remove('is-sleeping');
        togglePanel('panel-chat', btnChat); 
    }
    resetInactivityTimer();
});

window.addEventListener('mousemove', resetInactivityTimer);
window.addEventListener('keydown', resetInactivityTimer);
if (chatInput) {
    chatInput.addEventListener('input', resetInactivityTimer);
    chatInput.addEventListener('focus', () => clearTimeout(inactivityTimer));
    chatInput.addEventListener('blur', resetInactivityTimer);
}

// Control manual del arrastre
if (grip) {
    grip.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (window.electronAPI) window.electronAPI.startDrag();
    });
}

window.addEventListener('mouseup', () => {
    if (window.electronAPI) window.electronAPI.stopDrag();
});

if (window.electronAPI) {
    window.electronAPI.onSnapComplete((edge) => {
        body.className = `theme-${config.theme} edge-${edge.toLowerCase()}`;
        resetInactivityTimer();
    });
}

// Panel Toggling
function togglePanel(panelId: string, btn: HTMLButtonElement) {
    if (!btn) return;
    const targetPanel = document.getElementById(panelId);
    const isAlreadyActive = btn.classList.contains('active');

    closeAllPanels();
    if (!isAlreadyActive) {
        btn.classList.add('active');
        if (contentArea) contentArea.classList.add('show');
        if (targetPanel) targetPanel.classList.add('active-view');
        isPanelOpen = true;
        if (window.electronAPI) window.electronAPI.setDimensiones(398, body.scrollHeight || 450);
    } else {
        isPanelOpen = false;
        if (window.electronAPI) window.electronAPI.setDimensiones(75, body.scrollHeight || 450);
    }
    resetInactivityTimer();
}

function closeAllPanels() {
    if (btnChat) btnChat.classList.remove('active');
    if (btnFolder) btnFolder.classList.remove('active');
    if (btnSettings) btnSettings.classList.remove('active');
    document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active-view'));
    if (contentArea) contentArea.classList.remove('show');
}

if (btnChat) btnChat.onclick = () => togglePanel('panel-chat', btnChat);
if (btnFolder) btnFolder.onclick = () => togglePanel('panel-folder', btnFolder);
if (btnSettings) btnSettings.onclick = () => togglePanel('panel-settings', btnSettings);

// Envío de Prompts
function mandarMensaje() {
    if (!chatInput) return;
    const texto = chatInput.value.trim();
    if (texto && window.electronAPI) {
        window.electronAPI.enviarPrompt(texto);
        chatInput.value = '';
        setLoadingState(true);
    }
}

function setLoadingState(loading: boolean) {
    if (sendBtn) sendBtn.disabled = loading;
    if (chatInput) chatInput.disabled = loading;
    const wrapper = document.getElementById('input-wrapper');
    if (wrapper) wrapper.classList.toggle('is-loading', loading);
}

if (chatInput) {
    chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') mandarMensaje(); });
}
if (sendBtn) sendBtn.onclick = () => mandarMensaje();

if (window.electronAPI) {
    window.electronAPI.onUsuarioMensaje((texto) => {
        if (!messagesContainer) return;
        const userDiv = document.createElement('div');
        userDiv.className = 'message user';
        userDiv.innerText = texto;
        messagesContainer.appendChild(userDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        ultimaRespuestaAgente = "";
    });

    let currentAgentElement: HTMLDivElement | null = null;
    window.electronAPI.onAgenteToken((token) => {
        if (!messagesContainer) return;
        if (!currentAgentElement) {
            currentAgentElement = document.createElement('div');
            currentAgentElement.className = 'message agent';
            messagesContainer.appendChild(currentAgentElement);
        }
        currentAgentElement.innerText += token;
        ultimaRespuestaAgente += token;
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    });

    window.electronAPI.onAgenteFin(() => {
        currentAgentElement = null;
        setLoadingState(false);
        if (chatInput) chatInput.focus();
    });
}

if (btnCopy) {
    btnCopy.onclick = () => {
        if (ultimaRespuestaAgente && window.electronAPI) {
            window.electronAPI.copiarTexto(ultimaRespuestaAgente);
            btnCopy.classList.add('active');
            setTimeout(() => btnCopy.classList.remove('active'), 250);
        }
    };
}

// Listeners Menús Configuración
document.getElementById('control-theme')?.addEventListener('click', (e) => {
    const target = e.target as HTMLButtonElement;
    if (target.classList.contains('segment-btn')) {
        config.theme = target.getAttribute('data-theme') || 'mirror';
        applyLoadedConfig();
        setupConfigUI();
        if (window.electronAPI) window.electronAPI.saveConfig(config);
    }
});

document.getElementById('control-opacity')?.addEventListener('click', (e) => {
    const target = e.target as HTMLButtonElement;
    if (target.classList.contains('segment-btn')) {
        config.opacity = parseFloat(target.getAttribute('data-val') || '0.65');
        applyLoadedConfig();
        setupConfigUI();
        if (window.electronAPI) window.electronAPI.saveConfig(config);
    }
});

document.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLButtonElement;
        config.circleColor = target.getAttribute('data-color') || '#ffffff';
        applyLoadedConfig();
        setupConfigUI();
        if (window.electronAPI) window.electronAPI.saveConfig(config);
    });
});

init();