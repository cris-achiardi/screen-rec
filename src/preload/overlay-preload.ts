// Preload for the local HTML windows (overlays and area selector).
// Each page can only use the channels listed for it here.
import { contextBridge, ipcRenderer } from 'electron';

interface PageChannels {
  send: string[];
  receive: string[];
}

const CHANNELS: Record<string, PageChannels> = {
  'recording-overlay.html': {
    send: ['webcam:change-size', 'recording:toggle-audio', 'recording:pause', 'recording:stop'],
    receive: ['initial-webcam-settings', 'recording-status-update', 'recording-started', 'audio-levels-update'],
  },
  'recording-area-overlay.html': {
    send: [],
    receive: [
      'recording-area-overlay:update',
      'recording-area-overlay:show',
      'recording-area-overlay:hide',
      'recording-status-update',
    ],
  },
  'webcam-preview.html': {
    send: [],
    receive: ['webcam-size-update', 'webcam-shape-update'],
  },
  'speaker-notes.html': {
    send: [
      'speaker-notes:close-requested',
      'speaker-notes:transparency-changed',
      'speaker-notes:content-changed',
      'speaker-notes:request-saved-content',
      'speaker-notes:resize-start',
      'speaker-notes:resize-delta',
      'speaker-notes:resize-end',
    ],
    receive: ['speaker-notes:saved-content'],
  },
  'area-selector.html': {
    send: ['area-selector:selection-complete', 'area-selector:cancelled'],
    receive: ['area-selector:work-area'],
  },
};

const page = window.location.pathname.split('/').pop() || '';
const allowed: PageChannels = Object.prototype.hasOwnProperty.call(CHANNELS, page)
  ? CHANNELS[page]
  : { send: [], receive: [] };

contextBridge.exposeInMainWorld('overlayAPI', {
  send: (channel: string, data?: unknown): void => {
    if (!allowed.send.includes(channel)) {
      throw new Error(`Channel not allowed: ${channel}`);
    }
    ipcRenderer.send(channel, data);
  },
  // The IPC event object is not passed on, only the payload
  on: (channel: string, callback: (data: unknown) => void): void => {
    if (!allowed.receive.includes(channel)) {
      throw new Error(`Channel not allowed: ${channel}`);
    }
    ipcRenderer.on(channel, (_event, data) => callback(data));
  },
});
