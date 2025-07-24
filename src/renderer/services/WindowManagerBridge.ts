import { EventEmitter } from 'events';
import { RecordingStatus, AudioLevels, WebcamPosition } from '../../types/RecordingUI';

/**
 * Bridge service to communicate with WindowManager in main process via IPC
 */
export class WindowManagerBridge extends EventEmitter {
  private static instance: WindowManagerBridge;

  private constructor() {
    super();
    this.setupIPCListeners();
  }

  public static getInstance(): WindowManagerBridge {
    if (!WindowManagerBridge.instance) {
      WindowManagerBridge.instance = new WindowManagerBridge();
    }
    return WindowManagerBridge.instance;
  }

  private setupIPCListeners(): void {
    // Listen for IPC messages from main process
    try {
      const { ipcRenderer } = require('electron');
      
      // Listen for recording control events from main process
      ipcRenderer.on('recording-controls:stop', () => {
        this.emit('recording-stop');
      });

      ipcRenderer.on('recording-controls:pause', () => {
        this.emit('recording-pause');
      });

      ipcRenderer.on('recording-controls:audio-toggle', (event: any, audioType: 'mic' | 'system') => {
        this.emit('audio-toggle', audioType);
      });

      ipcRenderer.on('recording-controls:webcam-position-change', (event: any, position: WebcamPosition) => {
        this.emit('webcam-position-change', position);
      });

      ipcRenderer.on('recording-controls:webcam-size-change', (event: any, size: 'small' | 'medium' | 'large') => {
        this.emit('webcam-size-change', size);
      });
      
      console.log('✅ WindowManagerBridge IPC listeners setup');
    } catch (error) {
      console.warn('⚠️ Could not setup IPC listeners:', error);
    }
  }

  async createRecordingOverlay(): Promise<void> {
    try {
      const { ipcRenderer } = require('electron');
      return ipcRenderer.invoke('window-manager:create-recording-overlay');
    } catch (error) {
      throw new Error('Electron IPC not available');
    }
  }

  async createWebcamPreview(_webcamStream: MediaStream): Promise<void> {
    try {
      const { ipcRenderer } = require('electron');
      // Note: We can't send MediaStream directly over IPC, so we'll handle this differently
      // The overlay will request camera access directly
      return ipcRenderer.invoke('window-manager:create-webcam-preview');
    } catch (error) {
      throw new Error('Electron IPC not available');
    }
  }

  updateRecordingStatus(status: RecordingStatus): void {
    try {
      const { ipcRenderer } = require('electron');
      ipcRenderer.send('window-manager:update-recording-status', status);
    } catch (error) {
      console.warn('⚠️ Could not send recording status update:', error);
    }
  }

  updateAudioLevels(levels: AudioLevels): void {
    try {
      const { ipcRenderer } = require('electron');
      ipcRenderer.send('window-manager:update-audio-levels', levels);
    } catch (error) {
      console.warn('⚠️ Could not send audio levels update:', error);
    }
  }

  updateWebcamPosition(position: WebcamPosition): void {
    try {
      const { ipcRenderer } = require('electron');
      ipcRenderer.send('window-manager:update-webcam-position', position);
    } catch (error) {
      console.warn('⚠️ Could not send webcam position update:', error);
    }
  }

  closeAllOverlays(): void {
    try {
      const { ipcRenderer } = require('electron');
      ipcRenderer.send('window-manager:close-all-overlays');
    } catch (error) {
      console.warn('⚠️ Could not close overlays:', error);
    }
  }

  destroy(): void {
    console.log('🔥 Destroying WindowManagerBridge');
    this.removeAllListeners();
  }
}