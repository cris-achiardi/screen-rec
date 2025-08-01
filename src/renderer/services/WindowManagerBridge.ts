import { EventEmitter } from 'events';
import { RecordingStatus, AudioLevels, WebcamPosition, RecordingArea } from '../../types/RecordingUI';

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
    // Listen for IPC messages from main process via electronAPI
    try {
      if (window.electronAPI) {
        // Listen for recording control events from main process
        window.electronAPI.onRecordingControlsStop(() => {
          this.emit('recording-stop');
        });

        window.electronAPI.onRecordingControlsPause(() => {
          this.emit('recording-pause');
        });

        window.electronAPI.onRecordingControlsAudioToggle((event: any, audioType: 'mic' | 'system') => {
          this.emit('audio-toggle', audioType);
        });

        window.electronAPI.onRecordingControlsWebcamPositionChange((event: any, position: WebcamPosition) => {
          this.emit('webcam-position-change', position);
        });

        window.electronAPI.onRecordingControlsWebcamSizeChange((event: any, size: 'small' | 'medium' | 'large') => {
          this.emit('webcam-size-change', size);
        });

        window.electronAPI.onRecordingControlsWebcamShapeChange((event: any, shape: 'rounded-square' | 'circle') => {
          this.emit('webcam-shape-change', shape);
        });
        
        console.log('✅ WindowManagerBridge IPC listeners setup');
      } else {
        console.warn('⚠️ electronAPI not available');
      }
    } catch (error) {
      console.warn('⚠️ Could not setup IPC listeners:', error);
    }
  }

  async createRecordingOverlay(webcamSettings?: { position?: string, size?: string, shape?: string }, demoSettings?: any): Promise<void> {
    if (window.electronAPI) {
      return window.electronAPI.createRecordingOverlay(webcamSettings, demoSettings);
    }
    throw new Error('Electron API not available');
  }

  async createWebcamPreview(): Promise<void> {
    if (window.electronAPI) {
      // Note: We can't send MediaStream directly over IPC, so we'll handle this differently
      // The overlay will request camera access directly
      return window.electronAPI.createWebcamPreview();
    }
    throw new Error('Electron API not available');
  }

  async createRecordingAreaOverlay(demoSettings?: any): Promise<void> {
    if (window.electronAPI) {
      return window.electronAPI.createRecordingAreaOverlay(demoSettings);
    }
    throw new Error('Electron API not available');
  }

  async hasWebcamPreview(): Promise<boolean> {
    if (window.electronAPI) {
      const result = await window.electronAPI.hasWebcamPreview();
      return result.exists;
    }
    return false;
  }

  async createSpeakerNotes(demoSettings?: any): Promise<void> {
    if (window.electronAPI) {
      return window.electronAPI.createSpeakerNotes(demoSettings);
    }
    throw new Error('Electron API not available');
  }

  async hasSpeakerNotes(): Promise<boolean> {
    if (window.electronAPI) {
      const result = await window.electronAPI.hasSpeakerNotes();
      return result.exists;
    }
    return false;
  }

  updateRecordingStatus(status: RecordingStatus): void {
    if (window.electronAPI) {
      window.electronAPI.updateRecordingStatus(status);
    } else {
      console.warn('⚠️ Could not send recording status update: electronAPI not available');
    }
  }

  updateAudioLevels(levels: AudioLevels): void {
    if (window.electronAPI) {
      window.electronAPI.updateAudioLevels(levels);
    } else {
      console.warn('⚠️ Could not send audio levels update: electronAPI not available');
    }
  }

  updateWebcamPosition(position: WebcamPosition): void {
    if (window.electronAPI) {
      window.electronAPI.updateWebcamPosition(position);
    } else {
      console.warn('⚠️ Could not send webcam position update: electronAPI not available');
    }
  }

  closeWebcamPreview(): void {
    if (window.electronAPI) {
      window.electronAPI.closeWebcamPreview();
    } else {
      console.warn('⚠️ Could not close webcam preview: electronAPI not available');
    }
  }

  closeAllOverlays(): void {
    if (window.electronAPI) {
      window.electronAPI.closeAllOverlays();
    } else {
      console.warn('⚠️ Could not close overlays: electronAPI not available');
    }
  }

  closeSpeakerNotes(): void {
    if (window.electronAPI) {
      window.electronAPI.closeSpeakerNotes();
    } else {
      console.warn('⚠️ Could not close Speaker Notes: electronAPI not available');
    }
  }

  setRecordingArea(area: RecordingArea): void {
    if (window.electronAPI) {
      window.electronAPI.setRecordingArea(area);
    } else {
      console.warn('⚠️ Could not set recording area: electronAPI not available');
    }
  }

  showRecordingAreaOverlay(): void {
    if (window.electronAPI) {
      window.electronAPI.showRecordingAreaOverlay();
    } else {
      console.warn('⚠️ Could not show recording area overlay: electronAPI not available');
    }
  }

  hideRecordingAreaOverlay(): void {
    if (window.electronAPI) {
      window.electronAPI.hideRecordingAreaOverlay();
    } else {
      console.warn('⚠️ Could not hide recording area overlay: electronAPI not available');
    }
  }

  updateRecordingAreaOverlay(area: RecordingArea): void {
    if (window.electronAPI) {
      window.electronAPI.updateRecordingAreaOverlay(area);
    } else {
      console.warn('⚠️ Could not update recording area overlay: electronAPI not available');
    }
  }

  sendRecordingStarted(): void {
    if (window.electronAPI) {
      window.electronAPI.sendRecordingStarted();
    } else {
      console.warn('⚠️ Could not send recording started notification: electronAPI not available');
    }
  }

  destroy(): void {
    console.log('🔥 Destroying WindowManagerBridge');
    this.removeAllListeners();
  }
}