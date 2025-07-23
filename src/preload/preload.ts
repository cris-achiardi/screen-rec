// All the Node.js APIs are available in the preload process.
// It has the same sandbox as a Chrome extension.
import { contextBridge, ipcRenderer } from 'electron';

// Expose APIs to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // Screen capture APIs
  getDesktopSources: () => ipcRenderer.invoke('get-desktop-sources'),
  
  // Permission APIs
  requestCameraPermission: () => ipcRenderer.invoke('request-camera-permission'),
  requestMicrophonePermission: () => ipcRenderer.invoke('request-microphone-permission'),
  
  // File system APIs
  saveFile: (buffer: ArrayBuffer, fileName: string) => 
    ipcRenderer.invoke('save-file', buffer, fileName),
  
  openFileLocation: (filePath: string) => 
    ipcRenderer.invoke('open-file-location', filePath),
  
  // System info
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
});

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
      saveFile: (buffer: ArrayBuffer, fileName: string) => Promise<string>;
      openFileLocation: (filePath: string) => Promise<void>;
      getSystemInfo: () => Promise<{
        platform: string;
        arch: string;
        version: string;
      }>;
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  console.log('Preload script loaded');
  console.log('Electron APIs exposed:', !!window.electronAPI);
});