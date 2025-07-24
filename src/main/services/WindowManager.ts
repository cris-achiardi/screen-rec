import { BrowserWindow, screen, ipcMain } from 'electron';
import { EventEmitter } from 'events';
import { WindowConfig, RecordingArea, RecordingStatus, AudioLevels, WebcamPosition, PreviewPosition } from '../../types/RecordingUI';

export class WindowManager extends EventEmitter {
  private windows: Map<string, BrowserWindow> = new Map();
  private recordingArea: RecordingArea | null = null;

  constructor() {
    super();
    this.setupIPCHandlers();
  }

  async createRecordingOverlay(): Promise<BrowserWindow> {
    try {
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
          contextIsolation: false
        }
      });

      // Set window to exclude from screen capture on macOS
      if (process.platform === 'darwin') {
        overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        // Additional macOS settings to exclude from screen capture
        try {
          // This is a workaround - set the window level high to avoid capture
          const win = overlayWindow as any;
          if (win.setWindowLevel) {
            win.setWindowLevel(25); // Above normal windows but below dock
          }
        } catch (error) {
          console.warn('⚠️ Could not set window level:', error);
        }
      }

      // Intelligent positioning based on recording area
      this.positionOverlay(overlayWindow, 'recording-controls');
      
      // Create overlay directory if it doesn't exist
      await this.ensureOverlayDirectory();
      
      // Load the overlay HTML
      await overlayWindow.loadFile('src/overlay/recording-overlay.html');
      
      this.windows.set('recording-overlay', overlayWindow);
      
      // Handle window events
      this.setupWindowEventHandlers(overlayWindow, 'recording-overlay');
      
      console.log('✅ Recording overlay created successfully');
      return overlayWindow;
    } catch (error) {
      console.error('❌ Failed to create recording overlay:', error);
      throw error;
    }
  }

  async createWebcamPreview(webcamStream: MediaStream | null = null): Promise<BrowserWindow> {
    try {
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

      // Set window to exclude from screen capture on macOS
      if (process.platform === 'darwin') {
        previewWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        // Additional macOS settings to exclude from screen capture
        try {
          // This is a workaround - set the window level high to avoid capture
          const win = previewWindow as any;
          if (win.setWindowLevel) {
            win.setWindowLevel(25); // Above normal windows but below dock
          }
        } catch (error) {
          console.warn('⚠️ Could not set window level:', error);
        }
      }

      this.positionOverlay(previewWindow, 'webcam-preview');
      
      await previewWindow.loadFile('src/overlay/webcam-preview.html');
      
      // If webcam stream provided, send it to preview window
      if (webcamStream) {
        previewWindow.webContents.once('dom-ready', () => {
          previewWindow.webContents.send('setup-webcam-stream', {
            streamId: webcamStream.id
          });
        });
      }

      this.windows.set('webcam-preview', previewWindow);
      
      // Handle window events
      this.setupWindowEventHandlers(previewWindow, 'webcam-preview');
      
      console.log('✅ Webcam preview created successfully');
      return previewWindow;
    } catch (error) {
      console.error('❌ Failed to create webcam preview:', error);
      throw error;
    }
  }

  private positionOverlay(window: BrowserWindow, type: 'recording-controls' | 'webcam-preview'): void {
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
    console.log(`📍 Positioned ${type} at (${x}, ${y})`);
  }

  private setupIPCHandlers(): void {
    // IPC handlers for renderer process communication
    ipcMain.handle('window-manager:create-recording-overlay', async () => {
      return this.createRecordingOverlay();
    });

    ipcMain.handle('window-manager:create-webcam-preview', async () => {
      return this.createWebcamPreview(null); // We'll handle stream setup differently
    });

    ipcMain.on('window-manager:update-recording-status', (event, status: RecordingStatus) => {
      this.updateRecordingStatus(status);
    });

    ipcMain.on('window-manager:update-audio-levels', (event, levels: AudioLevels) => {
      this.updateAudioLevels(levels);
    });

    ipcMain.on('window-manager:update-webcam-position', (event, position: WebcamPosition) => {
      this.updateWebcamPosition(position);
    });

    ipcMain.on('window-manager:close-all-overlays', () => {
      this.closeAllOverlays();
    });

    // Recording controls from overlay windows
    ipcMain.on('recording:stop', () => {
      console.log('🛑 Stop recording requested from overlay');
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:stop');
    });

    ipcMain.on('recording:pause', () => {
      console.log('⏸️ Pause recording requested from overlay');
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:pause');
    });

    ipcMain.on('recording:toggle-audio', (event, audioType: 'mic' | 'system') => {
      console.log(`🔊 Toggle ${audioType} audio requested from overlay`);
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:audio-toggle', audioType);
    });

    // Webcam controls from overlay windows
    ipcMain.on('webcam:change-position', (event, position: WebcamPosition) => {
      console.log(`📹 Webcam position change requested: ${position}`);
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:webcam-position-change', position);
    });

    ipcMain.on('webcam:change-size', (event, size: 'small' | 'medium' | 'large') => {
      console.log(`📹 Webcam size change requested: ${size}`);
      // Forward to renderer process  
      this.broadcastToRenderer('recording-controls:webcam-size-change', size);
    });

    // Preview position updates
    ipcMain.on('preview:change-position', (event, position: PreviewPosition) => {
      console.log(`🔄 Preview position change requested: ${position}`);
      const previewWindow = this.windows.get('webcam-preview');
      if (previewWindow) {
        this.repositionPreview(previewWindow, position);
      }
    });
  }

  private broadcastToRenderer(channel: string, ...args: any[]): void {
    // Send message to all renderer processes (usually main window)
    const allWindows = BrowserWindow.getAllWindows();
    allWindows.forEach(window => {
      if (!window.isDestroyed() && window.webContents) {
        try {
          window.webContents.send(channel, ...args);
        } catch (error) {
          console.warn(`⚠️ Failed to send message to renderer: ${error}`);
        }
      }
    });
  }

  private repositionPreview(window: BrowserWindow, position: PreviewPosition): void {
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
    console.log(`📍 Repositioned preview to ${position} at (${x}, ${y})`);
  }

  private setupWindowEventHandlers(window: BrowserWindow, type: string): void {
    // Handle window close
    window.on('closed', () => {
      console.log(`🪟 ${type} window closed`);
      this.handleWindowClosed(window);
    });

    // Handle crashes - use 'render-process-gone' instead of deprecated 'crashed'
    window.webContents.on('render-process-gone', (_event, details) => {
      console.error(`💥 ${type} window render process gone:`, details.reason);
      this.handleWindowCrash(window, type);
    });

    // Handle unresponsive
    window.webContents.on('unresponsive', () => {
      console.warn(`⚠️ ${type} window became unresponsive`);
    });

    window.webContents.on('responsive', () => {
      console.log(`✅ ${type} window became responsive again`);
    });
  }

  private handleWindowClosed(window: BrowserWindow): void {
    // Clean up references
    for (const [key, win] of this.windows.entries()) {
      if (win === window) {
        this.windows.delete(key);
        console.log(`🧹 Cleaned up reference for ${key}`);
        break;
      }
    }
  }

  private async handleWindowCrash(crashedWindow: BrowserWindow, type: string): Promise<void> {
    try {
      console.log(`🔄 Attempting to recreate crashed ${type} window`);
      
      // Remove crashed window reference
      this.windows.delete(type);
      
      // Recreate based on type
      if (type === 'recording-overlay') {
        await this.createRecordingOverlay();
      } else if (type === 'webcam-preview') {
        // Note: Would need webcam stream reference to recreate
        console.warn('Cannot recreate webcam preview without stream reference');
      }
      
    } catch (error) {
      console.error(`❌ Failed to recreate crashed ${type} window:`, error);
    }
  }

  updateRecordingStatus(status: RecordingStatus): void {
    // Send status to all overlay windows
    this.windows.forEach((window, key) => {
      if (!window.isDestroyed() && window.webContents) {
        try {
          window.webContents.send('recording-status-update', status);
        } catch (error) {
          console.warn(`⚠️ Failed to send status update to ${key}:`, error);
        }
      }
    });
  }

  updateAudioLevels(levels: AudioLevels): void {
    const overlayWindow = this.windows.get('recording-overlay');
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      try {
        overlayWindow.webContents.send('audio-levels-update', levels);
      } catch (error) {
        console.warn('⚠️ Failed to send audio levels update:', error);
      }
    }
  }

  updateWebcamPosition(position: WebcamPosition): void {
    // Send position update to preview window
    const previewWindow = this.windows.get('webcam-preview');
    if (previewWindow && !previewWindow.isDestroyed()) {
      try {
        previewWindow.webContents.send('webcam-position-update', position);
      } catch (error) {
        console.warn('⚠️ Failed to send webcam position update:', error);
      }
    }
  }

  closeAllOverlays(): void {
    console.log('🚪 Closing all overlay windows');
    
    this.windows.forEach((window, key) => {
      if (!window.isDestroyed()) {
        try {
          window.close();
          console.log(`✅ Closed ${key} window`);
        } catch (error) {
          console.warn(`⚠️ Error closing ${key} window:`, error);
        }
      }
    });
    
    this.windows.clear();
    console.log('🧹 All overlay windows closed and references cleared');
  }

  setRecordingArea(area: RecordingArea): void {
    this.recordingArea = area;
    console.log('📏 Recording area updated:', area);
  }

  getWindow(type: string): BrowserWindow | undefined {
    return this.windows.get(type);
  }

  private async ensureOverlayDirectory(): Promise<void> {
    const fs = require('fs').promises;
    const path = require('path');
    
    try {
      const overlayDir = path.join(__dirname, '..', 'overlay');
      await fs.mkdir(overlayDir, { recursive: true });
    } catch (error) {
      console.warn('⚠️ Could not create overlay directory:', error);
    }
  }

  // Cleanup method for graceful shutdown
  destroy(): void {
    console.log('🔥 Destroying WindowManager');
    
    // Remove all IPC listeners
    ipcMain.removeAllListeners('recording:stop');
    ipcMain.removeAllListeners('recording:pause');
    ipcMain.removeAllListeners('recording:toggle-audio');
    ipcMain.removeAllListeners('webcam:change-position');
    ipcMain.removeAllListeners('webcam:change-size');
    ipcMain.removeAllListeners('preview:change-position');
    
    // Close all windows
    this.closeAllOverlays();
    
    // Remove all event listeners
    this.removeAllListeners();
    
    console.log('✅ WindowManager destroyed');
  }
}