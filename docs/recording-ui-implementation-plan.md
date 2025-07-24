# Plan de Implementación - UI Durante Grabación

## Executive Summary

Este plan detalla la implementación completa del sistema de UI flotante durante grabación para ScreenRec Pro, incluyendo Recording Overlay con controles, Webcam Preview, y todas las integraciones necesarias con la arquitectura existente.

**Objetivo**: Crear una experiencia similar a Loom con controles profesionales visibles durante grabación pero invisibles en el video final.

**Timeline**: 2-3 semanas de desarrollo
**Complejidad**: Media-Alta (múltiples ventanas flotantes + sincronización)

---

## Phase 1: Architecture Setup (Semana 1)

### 🎯 Objetivo
Establecer la base arquitectónica para múltiples ventanas flotantes y comunicación entre servicios.

### 1.1 WindowManager Service

#### Responsabilidades:
- Gestionar múltiples ventanas flotantes (overlay + preview)
- Posicionamiento inteligente según área de grabación
- Comunicación IPC entre ventanas
- Lifecycle management (crear/mostrar/ocultar/destruir)

#### Implementación:

```typescript
// src/services/WindowManager.ts
import { BrowserWindow, screen, ipcMain } from 'electron';

export interface WindowConfig {
  width: number;
  height: number;
  x?: number;
  y?: number;
  alwaysOnTop: boolean;
  transparent: boolean;
  frame: boolean;
  resizable?: boolean;
  movable?: boolean;
}

export class WindowManager {
  private windows: Map<string, BrowserWindow> = new Map();
  private recordingArea: RecordingArea | null = null;

  constructor() {
    this.setupIPCHandlers();
  }

  async createRecordingOverlay(): Promise<BrowserWindow> {
    const overlayWindow = new BrowserWindow({
      width: 380,
      height: 160,
      alwaysOnTop: true,
      skipTaskbar: true,
      transparent: true,
      frame: false,
      resizable: false,
      movable: true,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        enableRemoteModule: true
      }
    });

    // Posición inteligente basada en área de grabación
    this.positionOverlay(overlayWindow, 'recording-controls');
    
    await overlayWindow.loadFile('src/overlay/recording-overlay.html');
    
    this.windows.set('recording-overlay', overlayWindow);
    return overlayWindow;
  }

  async createWebcamPreview(webcamStream: MediaStream): Promise<BrowserWindow> {
    const previewWindow = new BrowserWindow({
      width: 300,
      height: 225,
      alwaysOnTop: true,
      skipTaskbar: true,
      transparent: true,
      frame: false,
      resizable: false,
      movable: false,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false
      }
    });

    this.positionOverlay(previewWindow, 'webcam-preview');
    
    await previewWindow.loadFile('src/overlay/webcam-preview.html');
    
    // Send webcam stream to preview window
    previewWindow.webContents.once('dom-ready', () => {
      previewWindow.webContents.send('setup-webcam-stream', {
        streamId: webcamStream.id
      });
    });

    this.windows.set('webcam-preview', previewWindow);
    return previewWindow;
  }

  private positionOverlay(window: BrowserWindow, type: 'recording-controls' | 'webcam-preview') {
    const displays = screen.getAllDisplays();
    const primaryDisplay = displays[0];
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
    
    const margin = 20;
    let x: number, y: number;

    switch (type) {
      case 'recording-controls':
        // Bottom center of screen
        x = (screenWidth - 380) / 2;
        y = screenHeight - 160 - margin;
        break;
        
      case 'webcam-preview':
        // Top right corner by default
        x = screenWidth - 300 - margin;
        y = margin;
        break;
    }

    window.setPosition(x, y);
  }

  private setupIPCHandlers() {
    // Recording controls
    ipcMain.on('recording:stop', () => {
      this.emit('recording-stop');
    });

    ipcMain.on('recording:pause', () => {
      this.emit('recording-pause');
    });

    ipcMain.on('recording:toggle-audio', (event, audioType: 'mic' | 'system') => {
      this.emit('audio-toggle', audioType);
    });

    // Webcam controls
    ipcMain.on('webcam:change-position', (event, position: WebcamPosition) => {
      this.emit('webcam-position-change', position);
    });

    ipcMain.on('webcam:change-size', (event, size: 'small' | 'medium' | 'large') => {
      this.emit('webcam-size-change', size);
    });

    // Preview position updates
    ipcMain.on('preview:change-position', (event, position: PreviewPosition) => {
      const previewWindow = this.windows.get('webcam-preview');
      if (previewWindow) {
        this.repositionPreview(previewWindow, position);
      }
    });
  }

  private repositionPreview(window: BrowserWindow, position: PreviewPosition) {
    const displays = screen.getAllDisplays();
    const primaryDisplay = displays[0];
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
    const margin = 20;
    
    let x: number, y: number;

    switch (position) {
      case 'top-left':
        x = margin;
        y = margin;
        break;
      case 'top-right':
        x = screenWidth - 300 - margin;
        y = margin;
        break;
      case 'bottom-left':
        x = margin;
        y = screenHeight - 225 - margin;
        break;
      case 'bottom-right':
        x = screenWidth - 300 - margin;
        y = screenHeight - 225 - margin;
        break;
    }

    window.setPosition(x, y);
  }

  updateRecordingStatus(status: RecordingStatus) {
    // Send status to all overlay windows
    this.windows.forEach(window => {
      window.webContents.send('recording-status-update', status);
    });
  }

  updateAudioLevels(levels: AudioLevels) {
    const overlayWindow = this.windows.get('recording-overlay');
    if (overlayWindow) {
      overlayWindow.webContents.send('audio-levels-update', levels);
    }
  }

  closeAllOverlays() {
    this.windows.forEach(window => {
      if (!window.isDestroyed()) {
        window.close();
      }
    });
    this.windows.clear();
  }

  // Event emitter functionality
  private listeners: Map<string, Function[]> = new Map();

  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  private emit(event: string, ...args: any[]) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => callback(...args));
    }
  }
}
```

### 1.2 Types & Interfaces

```typescript
// src/types/RecordingUI.ts
export interface RecordingStatus {
  isRecording: boolean;
  isPaused: boolean;
  elapsed: number;
  fileSize: number;
  fps: number;
  quality: string;
}

export interface AudioLevels {
  mic: number;
  system: number;
  micMuted: boolean;
  systemMuted: boolean;
}

export interface WebcamControls {
  position: WebcamPosition;
  size: 'small' | 'medium' | 'large';
  visible: boolean;
}

export type WebcamPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type PreviewPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface RecordingArea {
  x: number;
  y: number;
  width: number;
  height: number;
}
```

---

## Phase 2: Recording Overlay Components (Semana 1-2)

### 🎯 Objetivo
Crear los componentes React para los controles flotantes basados en los mockups.

### 2.1 Recording Overlay HTML & CSS

```html
<!-- src/overlay/recording-overlay.html -->
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Recording Controls</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      background: transparent;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      user-select: none;
      overflow: hidden;
    }

    .recording-overlay {
      background: rgba(0, 0, 0, 0.85);
      border-radius: 24px;
      padding: 16px 20px;
      backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
      display: flex;
      align-items: center;
      gap: 16px;
      min-width: 380px;
    }

    .webcam-controls {
      display: flex;
      align-items: center;
      gap: 12px;
      padding-right: 16px;
      border-right: 1px solid rgba(255, 255, 255, 0.2);
    }

    .size-selector {
      display: flex;
      gap: 4px;
      align-items: center;
    }

    .size-dot {
      background: rgba(255, 255, 255, 0.3);
      border: none;
      border-radius: 50%;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .size-dot:hover {
      background: rgba(255, 255, 255, 0.5);
    }

    .size-dot.active {
      background: #007AFF;
      box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.3);
    }

    .size-dot.small { width: 8px; height: 8px; }
    .size-dot.medium { width: 12px; height: 12px; }
    .size-dot.large { width: 16px; height: 16px; }

    .position-grid {
      position: relative;
      width: 32px;
      height: 24px;
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.05);
    }

    .position-dot {
      position: absolute;
      width: 4px;
      height: 4px;
      background: rgba(255, 255, 255, 0.5);
      border: none;
      border-radius: 50%;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .position-dot:hover {
      background: rgba(255, 255, 255, 0.8);
      transform: scale(1.2);
    }

    .position-dot.active {
      background: #007AFF;
      box-shadow: 0 0 0 1px rgba(0, 122, 255, 0.5);
    }

    .position-dot.top-left { top: 3px; left: 3px; }
    .position-dot.top-right { top: 3px; right: 3px; }
    .position-dot.bottom-left { bottom: 3px; left: 3px; }
    .position-dot.bottom-right { bottom: 3px; right: 3px; }

    .recording-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .audio-control {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .audio-btn {
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.1);
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }

    .audio-btn:hover {
      background: rgba(255, 255, 255, 0.2);
    }

    .audio-btn.muted {
      background: rgba(255, 70, 70, 0.8);
    }

    .audio-wave {
      display: flex;
      gap: 1px;
      align-items: end;
      height: 16px;
    }

    .wave-bar {
      width: 2px;
      background: rgba(255, 255, 255, 0.3);
      border-radius: 1px;
      transition: all 0.1s ease;
    }

    .wave-bar.active {
      background: #00D4AA;
      animation: wave-pulse 0.8s ease-in-out infinite alternate;
    }

    @keyframes wave-pulse {
      from { opacity: 0.6; }
      to { opacity: 1; }
    }

    .control-btn {
      width: 36px;
      height: 36px;
      border: none;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.15);
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
      font-size: 14px;
    }

    .control-btn:hover {
      background: rgba(255, 255, 255, 0.25);
      transform: scale(1.05);
    }

    .control-btn.stop {
      background: rgba(255, 70, 70, 0.8);
    }

    .control-btn.stop:hover {
      background: rgba(255, 70, 70, 1);
    }

    .timer {
      color: #00D4AA;
      font-weight: 600;
      font-size: 14px;
      font-variant-numeric: tabular-nums;
      min-width: 48px;
    }

    .recording-dot {
      width: 8px;
      height: 8px;
      background: #ff4444;
      border-radius: 50%;
      animation: recording-pulse 1.5s ease-in-out infinite;
      margin-right: 8px;
    }

    @keyframes recording-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.3; }
    }
  </style>
</head>
<body>
  <div class="recording-overlay">
    <!-- Webcam Controls -->
    <div class="webcam-controls">
      <!-- Size Selector -->
      <div class="size-selector">
        <button class="size-dot small" data-size="small"></button>
        <button class="size-dot medium active" data-size="medium"></button>
        <button class="size-dot large" data-size="large"></button>
      </div>

      <!-- Position Grid -->
      <div class="position-grid">
        <button class="position-dot top-left" data-position="top-left"></button>
        <button class="position-dot top-right active" data-position="top-right"></button>
        <button class="position-dot bottom-left" data-position="bottom-left"></button>
        <button class="position-dot bottom-right" data-position="bottom-right"></button>
      </div>
    </div>

    <!-- Recording Controls -->
    <div class="recording-controls">
      <!-- Timer with recording indicator -->
      <div style="display: flex; align-items: center;">
        <div class="recording-dot"></div>
        <div class="timer" id="timer">00:00</div>
      </div>

      <!-- Mic Control -->
      <div class="audio-control">
        <button class="audio-btn" id="mic-btn" data-audio="mic">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
          </svg>
        </button>
        <div class="audio-wave" id="mic-wave">
          <div class="wave-bar" style="height: 4px;"></div>
          <div class="wave-bar" style="height: 8px;"></div>
          <div class="wave-bar" style="height: 12px;"></div>
          <div class="wave-bar" style="height: 8px;"></div>
          <div class="wave-bar" style="height: 4px;"></div>
        </div>
      </div>

      <!-- System Audio Control -->
      <div class="audio-control">
        <button class="audio-btn" id="system-btn" data-audio="system">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
          </svg>
        </button>
        <div class="audio-wave" id="system-wave">
          <div class="wave-bar" style="height: 4px;"></div>
          <div class="wave-bar" style="height: 8px;"></div>
          <div class="wave-bar" style="height: 12px;"></div>
          <div class="wave-bar" style="height: 8px;"></div>
          <div class="wave-bar" style="height: 4px;"></div>
        </div>
      </div>

      <!-- Pause Button -->
      <button class="control-btn" id="pause-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
        </svg>
      </button>

      <!-- Stop Button -->
      <button class="control-btn stop" id="stop-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="6" width="12" height="12"/>
        </svg>
      </button>
    </div>
  </div>

  <script>
    const { ipcRenderer } = require('electron');

    // State management
    let recordingState = {
      isRecording: false,
      isPaused: false,
      elapsed: 0,
      micMuted: false,
      systemMuted: false,
      webcamPosition: 'top-right',
      webcamSize: 'medium'
    };

    // Initialize overlay
    function initializeOverlay() {
      setupEventListeners();
      setupIPCListeners();
      updateUI();
    }

    function setupEventListeners() {
      // Position controls
      document.querySelectorAll('.position-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const position = e.target.dataset.position;
          updatePreviewPosition(position);
        });
      });
    }

    function setupIPCListeners() {
      // Setup webcam stream
      ipcRenderer.on('setup-webcam-stream', async (event, { streamId }) => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: streamId } }
          });
          document.getElementById('webcam-video').srcObject = stream;
        } catch (error) {
          console.error('Error setting up webcam preview:', error);
        }
      });

      // Recording status updates
      ipcRenderer.on('recording-status-update', (event, status) => {
        previewState.isRecording = status.isRecording;
        updateRecordingIndicator();
      });

      // Position updates from main controls
      ipcRenderer.on('webcam-position-update', (event, position) => {
        previewState.position = position;
        updatePositionButtons();
      });
    }

    function updatePreviewPosition(position) {
      previewState.position = position;
      ipcRenderer.send('preview:change-position', position);
      updatePositionButtons();
    }

    function updatePositionButtons() {
      document.querySelectorAll('.position-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.position === previewState.position);
      });
    }

    function updateRecordingIndicator() {
      const indicator = document.getElementById('recording-indicator');
      indicator.style.display = previewState.isRecording ? 'block' : 'none';
    }

    // Initialize when DOM is ready
    document.addEventListener('DOMContentLoaded', initializePreview);
  </script>
</body>
</html>
```

---

## Phase 3: Integration with ComposedRecordingService (Semana 2)

### 🎯 Objetivo
Integrar el sistema de UI flotante con el servicio de grabación existente.

### 3.1 Enhanced ComposedRecordingService

```typescript
// src/services/ComposedRecordingService.ts (Enhanced)
import { WindowManager } from './WindowManager';
import { AudioLevelMonitor } from './AudioLevelMonitor';

export class ComposedRecordingService extends EventEmitter {
  private windowManager: WindowManager;
  private audioMonitor: AudioLevelMonitor;
  private recordingTimer: NodeJS.Timeout | null = null;
  private recordingStartTime: number = 0;
  private currentWebcamSize: 'small' | 'medium' | 'large' = 'medium';
  private currentWebcamPosition: WebcamPosition = 'top-right';

  // Existing properties...
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private screenStream: MediaStream;
  private webcamStream: MediaStream;
  private audioContext: AudioContext;
  private systemGain: GainNode;
  private micGain: GainNode;

  constructor() {
    super();
    this.windowManager = new WindowManager();
    this.audioMonitor = new AudioLevelMonitor();
    this.setupWindowManagerListeners();
  }

  async startRecording(config: RecordingConfig): Promise<void> {
    try {
      // 1. Setup existing recording infrastructure
      await this.setupScreenCapture(config);
      await this.setupWebcamCapture(config);
      await this.setupAudioSources(config);
      await this.setupCanvas(config);

      // 2. Create and show UI overlays
      await this.setupRecordingUI();

      // 3. Start actual recording
      await this.startComposedRecording();

      // 4. Start monitoring and timers
      this.startRecordingTimer();
      this.startAudioLevelMonitoring();

      console.log('Recording started with UI overlays');
    } catch (error) {
      console.error('Error starting recording:', error);
      await this.cleanup();
      throw error;
    }
  }

  private async setupRecordingUI(): Promise<void> {
    // Create recording overlay
    await this.windowManager.createRecordingOverlay();

    // Create webcam preview if webcam is enabled
    if (this.webcamStream) {
      await this.windowManager.createWebcamPreview(this.webcamStream);
    }

    // Update initial recording status
    this.updateRecordingStatus({
      isRecording: true,
      isPaused: false,
      elapsed: 0,
      fileSize: 0,
      fps: 30,
      quality: this.config.quality
    });
  }

  private setupWindowManagerListeners(): void {
    this.windowManager.on('recording-stop', () => {
      this.stopRecording();
    });

    this.windowManager.on('recording-pause', () => {
      this.togglePause();
    });

    this.windowManager.on('audio-toggle', (audioType: 'mic' | 'system') => {
      this.toggleAudioMute(audioType);
    });

    this.windowManager.on('webcam-position-change', (position: WebcamPosition) => {
      this.updateWebcamPosition(position);
    });

    this.windowManager.on('webcam-size-change', (size: 'small' | 'medium' | 'large') => {
      this.updateWebcamSize(size);
    });
  }

  private updateWebcamPosition(position: WebcamPosition): void {
    this.currentWebcamPosition = position;
    // Update will be reflected in next frame composition
  }

  private updateWebcamSize(size: 'small' | 'medium' | 'large'): void {
    this.currentWebcamSize = size;
    // Update will be reflected in next frame composition
  }

  private toggleAudioMute(audioType: 'mic' | 'system'): void {
    if (audioType === 'mic' && this.micGain) {
      const currentGain = this.micGain.gain.value;
      this.micGain.gain.value = currentGain > 0 ? 0 : 1;
    } else if (audioType === 'system' && this.systemGain) {
      const currentGain = this.systemGain.gain.value;
      this.systemGain.gain.value = currentGain > 0 ? 0 : 0.8;
    }
  }

  private startRecordingTimer(): void {
    this.recordingStartTime = Date.now();
    this.recordingTimer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
      this.updateRecordingStatus({
        elapsed,
        fileSize: this.estimateFileSize(elapsed)
      });
    }, 1000);
  }

  private startAudioLevelMonitoring(): void {
    this.audioMonitor.start(this.audioContext, this.systemGain, this.micGain);
    this.audioMonitor.on('levels-update', (levels) => {
      this.windowManager.updateAudioLevels(levels);
    });
  }

  private updateRecordingStatus(partialStatus: Partial<RecordingStatus>): void {
    const currentStatus = {
      isRecording: this.isRecording,
      isPaused: this.isPaused,
      elapsed: 0,
      fileSize: 0,
      fps: 30,
      quality: this.config.quality,
      ...partialStatus
    };

    this.windowManager.updateRecordingStatus(currentStatus);
    this.emit('recording-status-change', currentStatus);
  }

  // Enhanced frame composition with dynamic webcam sizing and positioning
  private composeFrame(): void {
    if (!this.isRecording || this.isPaused) return;

    // Clear canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw screen content
    this.ctx.drawImage(this.screenVideo, 0, 0, this.canvas.width, this.canvas.height);

    // Draw webcam if enabled
    if (this.webcamVideo && this.config.includeWebcam) {
      const webcamBounds = this.calculateWebcamBounds();
      this.drawWebcamWithCurrentSettings(webcamBounds);
    }

    requestAnimationFrame(() => this.composeFrame());
  }

  private calculateWebcamBounds(): Rectangle {
    const canvasWidth = this.canvas.width;
    const canvasHeight = this.canvas.height;
    
    // Size multipliers
    const sizeMultipliers = {
      small: 0.15,
      medium: 0.2,
      large: 0.25
    };

    const baseSize = Math.min(canvasWidth, canvasHeight) * sizeMultipliers[this.currentWebcamSize];
    const webcamAspectRatio = this.webcamVideo.videoWidth / this.webcamVideo.videoHeight;
    
    const width = baseSize;
    const height = baseSize / webcamAspectRatio;
    
    const margin = 20;
    let x: number, y: number;

    switch (this.currentWebcamPosition) {
      case 'top-left':
        x = margin;
        y = margin;
        break;
      case 'top-right':
        x = canvasWidth - width - margin;
        y = margin;
        break;
      case 'bottom-left':
        x = margin;
        y = canvasHeight - height - margin;
        break;
      case 'bottom-right':
        x = canvasWidth - width - margin;
        y = canvasHeight - height - margin;
        break;
    }

    return { x, y, width, height };
  }

  private drawWebcamWithCurrentSettings(bounds: Rectangle): void {
    this.ctx.save();

    // Create circular or rounded rectangle mask based on current style
    // For now, using rounded rectangle
    const radius = 8;
    this.ctx.beginPath();
    this.ctx.roundRect(bounds.x, bounds.y, bounds.width, bounds.height, radius);
    this.ctx.clip();

    // Draw webcam video
    this.ctx.drawImage(this.webcamVideo, bounds.x, bounds.y, bounds.width, bounds.height);

    this.ctx.restore();

    // Add border
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.roundRect(bounds.x, bounds.y, bounds.width, bounds.height, radius);
    this.ctx.stroke();
  }

  async stopRecording(): Promise<string> {
    try {
      // Stop monitoring and timers
      if (this.recordingTimer) {
        clearInterval(this.recordingTimer);
        this.recordingTimer = null;
      }
      
      this.audioMonitor.stop();

      // Hide UI overlays
      this.windowManager.closeAllOverlays();

      // Stop actual recording
      const filePath = await this.stopComposedRecording();

      this.emit('recording-stopped', { filePath });
      return filePath;

    } catch (error) {
      console.error('Error stopping recording:', error);
      throw error;
    }
  }

  private async cleanup(): Promise<void> {
    if (this.recordingTimer) {
      clearInterval(this.recordingTimer);
    }
    
    this.audioMonitor?.stop();
    this.windowManager?.closeAllOverlays();
    
    // Cleanup existing streams and contexts
    await this.cleanupStreams();
  }

  private estimateFileSize(elapsed: number): number {
    // Rough estimation based on bitrate and elapsed time
    const bitrate = this.getBitrateForQuality(this.config.quality);
    return Math.floor((bitrate * elapsed) / 8); // Convert bits to bytes
  }

  private getBitrateForQuality(quality: string): number {
    const bitrates = {
      '1080p': 8000000, // 8 Mbps
      '2k': 12000000,   // 12 Mbps  
      '4k': 20000000    // 20 Mbps
    };
    return bitrates[quality] || 8000000;
  }
}
```

### 3.2 AudioLevelMonitor Service

```typescript
// src/services/AudioLevelMonitor.ts
export class AudioLevelMonitor extends EventEmitter {
  private analyserMic: AnalyserNode | null = null;
  private analyserSystem: AnalyserNode | null = null;
  private animationFrame: number | null = null;
  private isMonitoring = false;

  start(audioContext: AudioContext, systemGain: GainNode, micGain: GainNode): void {
    if (this.isMonitoring) return;

    // Create analysers for audio level monitoring
    this.analyserMic = audioContext.createAnalyser();
    this.analyserSystem = audioContext.createAnalyser();

    this.analyserMic.fftSize = 256;
    this.analyserSystem.fftSize = 256;

    // Connect to gain nodes
    micGain.connect(this.analyserMic);
    systemGain.connect(this.analyserSystem);

    this.isMonitoring = true;
    this.startMonitoringLoop();
  }

  private startMonitoringLoop(): void {
    const monitor = () => {
      if (!this.isMonitoring) return;

      const micLevel = this.getAudioLevel(this.analyserMic);
      const systemLevel = this.getAudioLevel(this.analyserSystem);

      const levels: AudioLevels = {
        mic: micLevel,
        system: systemLevel,
        micMuted: micLevel === 0,
        systemMuted: systemLevel === 0
      };

      this.emit('levels-update', levels);

      this.animationFrame = requestAnimationFrame(monitor);
    };

    monitor();
  }

  private getAudioLevel(analyser: AnalyserNode | null): number {
    if (!analyser) return 0;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i];
    }

    const average = sum / bufferLength;
    return Math.min(average / 128, 1); // Normalize to 0-1
  }

  stop(): void {
    this.isMonitoring = false;
    
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    this.analyserMic = null;
    this.analyserSystem = null;
  }
}
```

---

## Phase 4: UI Polish & Testing (Semana 2-3)

### 🎯 Objetivo
Pulir la experiencia de usuario y asegurar funcionamiento robusto.

### 4.1 Enhanced Styling & Animations

```css
/* Additional CSS enhancements */
.recording-overlay {
  /* Add subtle entrance animation */
  animation: slideUpFade 0.4s ease-out;
}

@keyframes slideUpFade {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.preview-container {
  /* Add entrance animation */
  animation: scaleInFade 0.5s ease-out;
}

@keyframes scaleInFade {
  from {
    opacity: 0;
    transform: scale(0.9);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* Smooth hover transitions */
.control-btn, .audio-btn, .size-dot, .position-dot {
  transform-origin: center;
  will-change: transform, background-color;
}

/* Improved visual feedback */
.control-btn:active {
  transform: scale(0.95);
}

.audio-btn:active {
  transform: scale(0.9);
}

/* Better accessibility */
.control-btn:focus,
.audio-btn:focus,
.size-dot:focus,
.position-dot:focus {
  outline: 2px solid #007AFF;
  outline-offset: 2px;
}
```

### 4.2 Error Handling & Edge Cases

```typescript
// Enhanced WindowManager with error handling
export class WindowManager {
  private createWindowSafely(config: WindowConfig, htmlFile: string): Promise<BrowserWindow> {
    return new Promise((resolve, reject) => {
      try {
        const window = new BrowserWindow(config);
        
        window.loadFile(htmlFile)
          .then(() => {
            // Ensure window is ready
            window.webContents.once('dom-ready', () => {
              resolve(window);
            });
          })
          .catch(reject);

        // Handle window close
        window.on('closed', () => {
          this.handleWindowClosed(window);
        });

        // Handle crashes
        window.webContents.on('crashed', () => {
          console.error('Overlay window crashed');
          this.recreateWindow(window, config, htmlFile);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  private handleWindowClosed(window: BrowserWindow): void {
    // Clean up references
    for (const [key, win] of this.windows.entries()) {
      if (win === window) {
        this.windows.delete(key);
        break;
      }
    }
  }

  private async recreateWindow(
    crashedWindow: BrowserWindow, 
    config: WindowConfig, 
    htmlFile: string
  ): Promise<void> {
    try {
      // Find which window crashed
      let windowType: string | null = null;
      for (const [key, win] of this.windows.entries()) {
        if (win === crashedWindow) {
          windowType = key;
          break;
        }
      }

      if (windowType) {
        console.log(`Recreating crashed window: ${windowType}`);
        
        // Remove crashed window
        this.windows.delete(windowType);
        
        // Create new window
        const newWindow = await this.createWindowSafely(config, htmlFile);
        this.windows.set(windowType, newWindow);
        
        // Restore state if needed
        this.restoreWindowState(windowType, newWindow);
      }
    } catch (error) {
      console.error('Failed to recreate crashed window:', error);
    }
  }
}
```

### 4.3 Performance Optimizations

```typescript
// Optimized audio level monitoring
export class AudioLevelMonitor {
  private readonly UPDATE_INTERVAL = 1000 / 30; // 30 FPS
  private lastUpdateTime = 0;

  private startMonitoringLoop(): void {
    const monitor = (currentTime: number) => {
      if (!this.isMonitoring) return;

      // Throttle updates to 30 FPS
      if (currentTime - this.lastUpdateTime >= this.UPDATE_INTERVAL) {
        const micLevel = this.getAudioLevel(this.analyserMic);
        const systemLevel = this.getAudioLevel(this.analyserSystem);

        // Only emit if levels changed significantly
        if (this.shouldUpdateLevels(micLevel, systemLevel)) {
          const levels: AudioLevels = {
            mic: micLevel,
            system: systemLevel,
            micMuted: this.checkIfMuted(micLevel),
            systemMuted: this.checkIfMuted(systemLevel)
          };

          this.emit('levels-update', levels);
          this.lastLevels = levels;
        }

        this.lastUpdateTime = currentTime;
      }

      this.animationFrame = requestAnimationFrame(monitor);
    };

    monitor(performance.now());
  }

  private shouldUpdateLevels(micLevel: number, systemLevel: number): boolean {
    if (!this.lastLevels) return true;
    
    const threshold = 0.05; // 5% change threshold
    return Math.abs(this.lastLevels.mic - micLevel) > threshold ||
           Math.abs(this.lastLevels.system - systemLevel) > threshold;
  }
}
```

---

## Phase 5: Integration Testing & Refinement (Semana 3)

### 🎯 Objetivo
Testing completo del sistema y refinamiento final.

### 5.1 Testing Checklist

#### **Core Functionality:**
- [ ] Recording overlay appears/disappears correctly
- [ ] Webcam preview shows and hides properly
- [ ] Audio controls mute/unmute both streams
- [ ] Webcam position changes reflect in recording
- [ ] Webcam size changes work during recording
- [ ] Timer updates correctly
- [ ] Audio level meters respond to real audio
- [ ] Pause/resume functionality works
- [ ] Stop recording closes all overlays

#### **UI/UX Testing:**
- [ ] Overlays position correctly on different screen sizes
- [ ] Hover states work smoothly
- [ ] Animations are fluid (60fps)
- [ ] Keyboard shortcuts work (if implemented)
- [ ] Multiple monitor support
- [ ] High DPI display compatibility

#### **Edge Cases:**
- [ ] Screen resolution changes during recording
- [ ] Audio device disconnection handling
- [ ] Webcam disconnection handling
- [ ] System sleep/wake during recording
- [ ] Multiple app instances
- [ ] Memory usage under long recordings (>1 hour)

### 5.2 Performance Benchmarks

```typescript
// Performance monitoring
export class PerformanceMonitor {
  private startTime: number = 0;
  private frameCount: number = 0;
  private lastFPSUpdate: number = 0;

  startMonitoring(): void {
    this.startTime = performance.now();
    this.monitorFPS();
  }

  private monitorFPS(): void {
    const monitor = () => {
      this.frameCount++;
      const currentTime = performance.now();
      
      if (currentTime - this.lastFPSUpdate >= 1000) {
        const fps = this.frameCount;
        console.log(`Recording FPS: ${fps}`);
        
        // Send to overlay for display
        this.emit('fps-update', fps);
        
        this.frameCount = 0;
        this.lastFPSUpdate = currentTime;
      }
      
      requestAnimationFrame(monitor);
    };
    
    monitor();
  }
}
```

---

## Implementation Summary

### **Architecture Overview:**
```
┌─────────────────────────────────────────────────────────────┐
│                    ScreenRec Pro                            │
├─────────────────────────────────────────────────────────────┤
│  Main Window (Configuration & File Management)             │
├─────────────────────────────────────────────────────────────┤
│  WindowManager Service                                      │
│  ├── Recording Overlay (Controls + Timer)                  │
│  └── Webcam Preview (Position Controls)                    │
├─────────────────────────────────────────────────────────────┤
│  ComposedRecordingService (Enhanced)                       │
│  ├── Canvas Composition (Screen + Webcam)                  │
│  ├── Audio Mixing (System + Mic)                          │
│  └── Real-time UI Sync                                     │
├─────────────────────────────────────────────────────────────┤
│  Supporting Services                                        │
│  ├── AudioLevelMonitor                                     │
│  ├── PerformanceMonitor                                    │
│  └── WindowStateManager                                    │
└─────────────────────────────────────────────────────────────┘
```

### **Key Benefits:**
- ✅ **Loom-like Experience**: Professional floating controls during recording
- ✅ **Clean Video Output**: Overlays invisible in final recording
- ✅ **Real-time Control**: Webcam position, size, audio levels adjustable live
- ✅ **Professional UI**: macOS-style design with smooth animations
- ✅ **Robust Architecture**: Error handling, performance monitoring, crash recovery
- ✅ **Minimal Changes**: Builds on existing ComposedRecordingService

### **Final Implementation Commands for Claude Code:**

```bash
# Phase 1: Architecture
claude-code "Implement the WindowManager service with multi-window management, IPC communication, and intelligent positioning based on the provided code structure."

# Phase 2: UI Components  
claude-code "Create the recording overlay HTML with webcam controls, audio controls, and recording controls exactly matching the provided mockup design."

# Phase 3: Integration
claude-code "Enhance ComposedRecordingService to integrate with WindowManager, add real-time webcam positioning/sizing, and implement audio level monitoring."

# Phase 4: Polish
claude-code "Add error handling, crash recovery, performance monitoring, and smooth animations to all overlay windows."

# Phase 5: Testing
claude-code "Implement comprehensive testing framework and performance benchmarks for the recording UI system."
```

Esta implementación te dará una experiencia de grabación profesional idéntica a Loom, con controles flotantes elegantes que no interfieren con el video final. {
      // Webcam size controls
      document.querySelectorAll('.size-dot').forEach(dot => {
        dot.addEventListener('click', (e) => {
          const size = e.target.dataset.size;
          updateWebcamSize(size);
        });
      });

      // Webcam position controls
      document.querySelectorAll('.position-dot').forEach(dot => {
        dot.addEventListener('click', (e) => {
          const position = e.target.dataset.position;
          updateWebcamPosition(position);
        });
      });

      // Audio controls
      document.querySelectorAll('.audio-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const audioType = e.target.closest('.audio-btn').dataset.audio;
          toggleAudio(audioType);
        });
      });

      // Recording controls
      document.getElementById('pause-btn').addEventListener('click', togglePause);
      document.getElementById('stop-btn').addEventListener('click', stopRecording);
    }

    function setupIPCListeners() {
      ipcRenderer.on('recording-status-update', (event, status) => {
        recordingState = { ...recordingState, ...status };
        updateUI();
      });

      ipcRenderer.on('audio-levels-update', (event, levels) => {
        updateAudioWaves(levels);
        recordingState.micMuted = levels.micMuted;
        recordingState.systemMuted = levels.systemMuted;
        updateUI();
      });
    }

    function updateWebcamSize(size) {
      recordingState.webcamSize = size;
      ipcRenderer.send('webcam:change-size', size);
      updateUI();
    }

    function updateWebcamPosition(position) {
      recordingState.webcamPosition = position;
      ipcRenderer.send('webcam:change-position', position);
      updateUI();
    }

    function toggleAudio(audioType) {
      ipcRenderer.send('recording:toggle-audio', audioType);
    }

    function togglePause() {
      ipcRenderer.send('recording:pause');
    }

    function stopRecording() {
      ipcRenderer.send('recording:stop');
    }

    function updateUI() {
      // Update timer
      const minutes = Math.floor(recordingState.elapsed / 60);
      const seconds = recordingState.elapsed % 60;
      document.getElementById('timer').textContent = 
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

      // Update size selector
      document.querySelectorAll('.size-dot').forEach(dot => {
        dot.classList.toggle('active', dot.dataset.size === recordingState.webcamSize);
      });

      // Update position selector
      document.querySelectorAll('.position-dot').forEach(dot => {
        dot.classList.toggle('active', dot.dataset.position === recordingState.webcamPosition);
      });

      // Update audio buttons
      document.getElementById('mic-btn').classList.toggle('muted', recordingState.micMuted);
      document.getElementById('system-btn').classList.toggle('muted', recordingState.systemMuted);

      // Update pause button icon
      const pauseBtn = document.getElementById('pause-btn');
      if (recordingState.isPaused) {
        pauseBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z"/>
          </svg>
        `;
      } else {
        pauseBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
          </svg>
        `;
      }
    }

    function updateAudioWaves(levels) {
      updateWave('mic-wave', levels.mic, !levels.micMuted);
      updateWave('system-wave', levels.system, !levels.systemMuted);
    }

    function updateWave(waveId, level, active) {
      const wave = document.getElementById(waveId);
      const bars = wave.querySelectorAll('.wave-bar');
      const activeBars = Math.ceil(level * bars.length);

      bars.forEach((bar, index) => {
        const shouldBeActive = active && index < activeBars;
        bar.classList.toggle('active', shouldBeActive);
      });
    }

    // Initialize when DOM is ready
    document.addEventListener('DOMContentLoaded', initializeOverlay);
  </script>
</body>
</html>
```

### 2.2 Webcam Preview Window

```html
<!-- src/overlay/webcam-preview.html -->
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Webcam Preview</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      background: transparent;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      user-select: none;
      overflow: hidden;
    }

    .preview-container {
      position: relative;
      width: 300px;
      height: 225px;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      border: 2px solid rgba(255, 255, 255, 0.15);
      background: #1a1a1a;
    }

    #webcam-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      background: #1a1a1a;
    }

    .preview-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(
        135deg,
        transparent 0%,
        rgba(255, 255, 255, 0.02) 25%,
        transparent 50%,
        rgba(255, 255, 255, 0.02) 75%,
        transparent 100%
      );
      pointer-events: none;
    }

    .recording-indicator {
      position: absolute;
      top: 12px;
      right: 12px;
      width: 10px;
      height: 10px;
      background: #ff4444;
      border-radius: 50%;
      box-shadow: 0 0 0 2px rgba(255, 68, 68, 0.3);
      animation: recording-pulse 1.5s ease-in-out infinite;
    }

    @keyframes recording-pulse {
      0%, 100% { 
        opacity: 1; 
        transform: scale(1);
      }
      50% { 
        opacity: 0.6; 
        transform: scale(1.1);
      }
    }

    .position-controls {
      position: absolute;
      bottom: 12px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 4px;
      opacity: 0;
      transition: opacity 0.3s ease;
      background: rgba(0, 0, 0, 0.6);
      padding: 6px 8px;
      border-radius: 8px;
      backdrop-filter: blur(10px);
    }

    .preview-container:hover .position-controls {
      opacity: 1;
    }

    .position-btn {
      width: 20px;
      height: 20px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 4px;
      color: white;
      font-size: 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }

    .position-btn:hover {
      background: rgba(255, 255, 255, 0.2);
      transform: scale(1.05);
    }

    .position-btn.active {
      background: #007AFF;
      border-color: #007AFF;
    }

    .preview-label {
      position: absolute;
      top: 12px;
      left: 12px;
      background: rgba(0, 0, 0, 0.6);
      color: white;
      padding: 4px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 500;
      backdrop-filter: blur(10px);
      opacity: 0;
      transition: opacity 0.3s ease;
    }
    
    .preview-container:hover .preview-label {
      opacity: 1;
    }
  </style>
</head>
<body>
  <div class="preview-container">
    <video id="webcam-video" autoplay muted playsinline></video>
    <div class="preview-overlay"></div>
    <div class="recording-indicator" id="recording-indicator"></div>
    <div class="preview-label">Webcam Preview</div>
    
    <div class="position-controls">
      <button class="position-btn" data-position="top-left" title="Top Left">↖</button>
      <button class="position-btn active" data-position="top-right" title="Top Right">↗</button>
      <button class="position-btn" data-position="bottom-left" title="Bottom Left">↙</button>
      <button class="position-btn" data-position="bottom-right" title="Bottom Right">↘</button>
    </div>
  </div>

  <script>
    const { ipcRenderer } = require('electron');

    let previewState = {
      position: 'top-right',
      isRecording: false
    };

    function initializePreview() {
      setupEventListeners();
      setupIPCListeners();
    }

    function setupEventListeners()