# Ambient AI Overlay

Un asistente de escritorio minimalista, flotante y sin bordes diseñado sobre **Electron** y **TypeScript**. La aplicación implementa una interfaz translúcida con un efecto de vidrio ("Mirror Mode") que se acopla magnéticamente a los bordes de la pantalla y entra en un estado latente de burbuja compacta tras detectar inactividad, garantizando un entorno de trabajo libre de distracciones.

El sistema se conecta mediante un flujo de transmisión continua (streaming de tokens) a un microservicio local en **Python (Flask)**, el cual interactúa de forma nativa con modelos de lenguaje a través de **Ollama**.

---

## 🎯 Objetivo del Proyecto

El propósito de este proyecto es desarrollar una interfaz de usuario (UI) nativa para sistemas de escritorio que funcione como un *overlay* ambiental. A diferencia de las interfaces de chat web tradicionales, esta aplicación prioriza la accesibilidad inmediata mediante atajos o proximidad física del cursor, optimizando el espacio en pantalla y proporcionando respuestas de IA locales en tiempo real sin interrumpir el flujo de trabajo principal del usuario.

---

## 🛠️ Arquitectura y Estructura del Proyecto

La aplicación está dividida bajo el patrón de arquitectura de Electron, separando de forma estricta los privilegios del sistema operativo (Main Process) del entorno gráfico que renderiza la interfaz (Renderer Process).

```text
├── agente.py          # Microservicio Flask encargado del streaming con el SDK de Ollama
├── index.html         # Estructura semántica de la interfaz y componentes de paneles
├── style.css          # Hojas de estilo: efectos de desenfoque (blur), temas y animaciones
├── tsconfig.json      # Configuración del compilador de TypeScript
├── package.json       # Dependencias del proyecto y scripts de automatización
└── src/
    ├── main.ts        # Proceso Principal de Electron (Ventana, eventos IPC, imantación)
    ├── preload.ts     # Puente seguro (ContextBridge) que expone la API de Electron al frontend
    └── renderer.ts    # Proceso de Renderizado (Lógica de la UI, temporizadores e interacción)