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

export type WebcamPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | { x: number; y: number };
export type PreviewPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface RecordingArea {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio?: string;
}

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