// All the Node.js APIs are available in the preload process.
// It has the same sandbox as a Chrome extension.
import { contextBridge, ipcRenderer } from 'electron';

// Subscribe without handing the IPC event object to the page. Returns an unsubscribe function.
const subscribe = <T extends unknown[]>(channel: string, callback: (...args: T) => void): (() => void) => {
  const listener = (_event: unknown, ...args: unknown[]) => callback(...(args as T));
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
};

// API object to expose
const electronAPI = {
  // Screen capture APIs
  getDesktopSources: () => ipcRenderer.invoke('get-desktop-sources'),
  
  // Permission APIs
  requestCameraPermission: () => ipcRenderer.invoke('request-camera-permission'),
  requestMicrophonePermission: () => ipcRenderer.invoke('request-microphone-permission'),
  
  // File system APIs
  saveFile: (buffer: ArrayBuffer, fileName: string, recordingType?: 'fullscreen' | 'cropped' | 'backup') => 
    ipcRenderer.invoke('save-file', buffer, fileName, recordingType),
  
  openFileLocation: (filePath: string) => 
    ipcRenderer.invoke('open-file-location', filePath),
  
  // System info
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  
  // WindowManager APIs
  createRecordingOverlay: (webcamSettings?: any, demoSettings?: any) => ipcRenderer.invoke('window-manager:create-recording-overlay', webcamSettings, demoSettings),
  createWebcamPreview: () => ipcRenderer.invoke('window-manager:create-webcam-preview'),
  createAreaSelector: () => ipcRenderer.invoke('window-manager:create-area-selector'),
  createSpeakerNotes: (demoSettings?: any) => ipcRenderer.invoke('window-manager:create-speaker-notes', demoSettings),
  hasWebcamPreview: () => ipcRenderer.invoke('window-manager:has-webcam-preview'),
  hasSpeakerNotes: () => ipcRenderer.invoke('window-manager:has-speaker-notes'),
  updateRecordingStatus: (status: any) => ipcRenderer.send('window-manager:update-recording-status', status),
  updateAudioLevels: (levels: any) => ipcRenderer.send('window-manager:update-audio-levels', levels),
  updateWebcamPosition: (position: any) => ipcRenderer.send('window-manager:update-webcam-position', position),
  closeWebcamPreview: () => ipcRenderer.send('window-manager:close-webcam-preview'),
  closeSpeakerNotes: () => ipcRenderer.send('window-manager:close-speaker-notes'),
  closeAllOverlays: () => ipcRenderer.send('window-manager:close-all-overlays'),
  setRecordingArea: (area: any) => ipcRenderer.send('window-manager:set-recording-area', area),
  
  // Recording area overlay APIs
  createRecordingAreaOverlay: (demoSettings?: any) => ipcRenderer.invoke('window-manager:create-recording-area-overlay', demoSettings),
  showRecordingAreaOverlay: () => ipcRenderer.send('window-manager:show-recording-area-overlay'),
  hideRecordingAreaOverlay: () => ipcRenderer.send('window-manager:hide-recording-area-overlay'),
  updateRecordingAreaOverlay: (area: any) => ipcRenderer.send('window-manager:update-recording-area-overlay', area),
  
  // Direct IPC for webcam changes (from overlay windows)
  sendWebcamShapeChange: (shape: 'rounded-square' | 'circle') => ipcRenderer.send('webcam:change-shape', shape),
  sendWebcamPositionChange: (position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | { x: number; y: number }) => ipcRenderer.send('webcam:change-position', position),
  sendWebcamSizeChange: (size: 'small' | 'medium' | 'large') => ipcRenderer.send('webcam:change-size', size),
  
  // 🔒 CORRUPTION FIX: Recording state management
  sendRecordingStarted: () => ipcRenderer.send('window-manager:recording-started'),
  
  // FFmpeg processing APIs
  processVideoWithFFmpeg: (request: any) => ipcRenderer.invoke('ffmpeg:process-video', request),
  
  // IPC event listeners
  onRecordingControlsStop: (callback: () => void) => subscribe('recording-controls:stop', callback),
  onRecordingControlsPause: (callback: () => void) => subscribe('recording-controls:pause', callback),
  onRecordingControlsAudioToggle: (callback: (audioType: 'mic' | 'system') => void) => 
    subscribe('recording-controls:audio-toggle', callback),
  onRecordingControlsWebcamPositionChange: (callback: (position: any) => void) => 
    subscribe('recording-controls:webcam-position-change', callback),
  onRecordingControlsWebcamSizeChange: (callback: (size: 'small' | 'medium' | 'large') => void) => 
    subscribe('recording-controls:webcam-size-change', callback),
  onRecordingControlsWebcamShapeChange: (callback: (shape: 'rounded-square' | 'circle') => void) => 
    subscribe('recording-controls:webcam-shape-change', callback),
  onSpeakerNotesClosed: (callback: () => void) => subscribe('speaker-notes:closed', callback),
  onAreaSelectionComplete: (callback: (areaData: any) => void) => subscribe('area-selector:selection-complete', callback),
  onAreaSelectionCancelled: (callback: () => void) => subscribe('area-selector:cancelled', callback),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// Type definitions for TypeScript
declare global {
  interface Window {
    electronAPI: {
      getDesktopSources: () => Promise<{
        id: string;
        name: string;
        thumbnail: string;
        display_id?: string;
      }[]>;
      requestCameraPermission: () => Promise<boolean>;
      requestMicrophonePermission: () => Promise<boolean>;
      saveFile: (buffer: ArrayBuffer, fileName: string, recordingType?: 'fullscreen' | 'cropped' | 'backup') => Promise<string>;
      openFileLocation: (filePath: string) => Promise<void>;
      getSystemInfo: () => Promise<{
        platform: string;
        arch: string;
        version: string;
      }>;
      
      // WindowManager APIs
      createRecordingOverlay: (webcamSettings?: any, demoSettings?: any) => Promise<void>;
      createWebcamPreview: () => Promise<void>;
      createAreaSelector: () => Promise<void>;
      createSpeakerNotes: (demoSettings?: any) => Promise<void>;
      hasWebcamPreview: () => Promise<{ exists: boolean }>;
      hasSpeakerNotes: () => Promise<{ exists: boolean }>;
      updateRecordingStatus: (status: any) => void;
      updateAudioLevels: (levels: any) => void;
      updateWebcamPosition: (position: any) => void;
      closeWebcamPreview: () => void;
      closeSpeakerNotes: () => void;
      closeAllOverlays: () => void;
      setRecordingArea: (area: any) => void;
      
      // Recording area overlay APIs
      createRecordingAreaOverlay: (demoSettings?: any) => Promise<void>;
      showRecordingAreaOverlay: () => void;
      hideRecordingAreaOverlay: () => void;
      updateRecordingAreaOverlay: (area: any) => void;
      
      // Direct IPC for webcam changes
      sendWebcamShapeChange: (shape: 'rounded-square' | 'circle') => void;
      sendWebcamPositionChange: (position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | { x: number; y: number }) => void;
      sendWebcamSizeChange: (size: 'small' | 'medium' | 'large') => void;
      
      // 🔒 CORRUPTION FIX: Recording state management
      sendRecordingStarted: () => void;
      
      // FFmpeg processing APIs
      processVideoWithFFmpeg: (request: any) => Promise<{ success: boolean; processedData?: ArrayBuffer; error?: string }>;
      
      // IPC event listeners
      onRecordingControlsStop: (callback: () => void) => () => void;
      onRecordingControlsPause: (callback: () => void) => () => void;
      onRecordingControlsAudioToggle: (callback: (audioType: 'mic' | 'system') => void) => () => void;
      onRecordingControlsWebcamPositionChange: (callback: (position: any) => void) => () => void;
      onRecordingControlsWebcamSizeChange: (callback: (size: 'small' | 'medium' | 'large') => void) => () => void;
      onRecordingControlsWebcamShapeChange: (callback: (shape: 'rounded-square' | 'circle') => void) => () => void;
      onSpeakerNotesClosed: (callback: () => void) => () => void;
      onAreaSelectionComplete: (callback: (areaData: any) => void) => () => void;
      onAreaSelectionCancelled: (callback: () => void) => () => void;
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  console.log('Preload script loaded');
});