export type VideoQuality = '1080p' | '2k' | '4k';
export type VideoFormat = 'webm' | 'mp4';

import { WebcamPosition } from '../../types/RecordingUI';

export interface RecordingConfig {
  quality: VideoQuality;
  includeWebcam: boolean;
  webcamPosition: WebcamPosition;
  primaryFeed: 'screen' | 'webcam';
  outputPath: string;
  fileName: string;
}

export interface HardwareInfo {
  hasHardwareAcceleration: boolean;
  supportedEncoders: string[];
  maxRecommendedQuality: VideoQuality;
  availableMemory: number;
}

export interface CaptureService {
  startScreenCapture(quality: VideoQuality): Promise<MediaStream>;
  startWebcamCapture(): Promise<MediaStream>;
  stopCapture(): void;
  switchPrimaryFeed(feed: 'screen' | 'webcam'): void;
}

export interface RecordingService {
  startRecording(config: RecordingConfig): Promise<void>;
  stopRecording(): Promise<string>; // Returns file path
  pauseRecording(): void;
  resumeRecording(): void;
}

export interface EncodingService {
  detectHardwareCapabilities(): HardwareInfo;
  setupEncoder(quality: VideoQuality): EncoderConfig;
  combineStreams(screen: MediaStream, webcam: MediaStream): MediaStream;
}

export interface FileService {
  getDefaultSavePath(): string;
  ensureDirectoryExists(path: string): void;
  generateFileName(prefix: string): string;
  openFileLocation(filePath: string): void;
}

export interface EncoderConfig {
  codec: string;
  bitrate: number;
  fps: number;
  useHardwareAcceleration: boolean;
}

export interface AppState {
  isRecording: boolean;
  isPaused: boolean;
  currentQuality: VideoQuality;
  recordingConfig: RecordingConfig;
  hardwareInfo?: HardwareInfo;
}

export interface DesktopSource {
  id: string;
  name: string;
  thumbnail: string;
  display_id?: string;
  area?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}