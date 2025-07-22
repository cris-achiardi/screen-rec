import { create } from 'zustand';
import { VideoQuality, RecordingConfig, HardwareInfo } from '../types';

interface AppState {
  // Recording state
  isRecording: boolean;
  isPaused: boolean;
  recordingStartTime?: Date;
  
  // Configuration
  currentQuality: VideoQuality;
  recordingConfig: RecordingConfig;
  
  // Webcam settings
  webcamEnabled: boolean;
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  
  // Hardware info
  hardwareInfo?: HardwareInfo;
  
  // Streams
  screenStream?: MediaStream;
  webcamStream?: MediaStream;
  
  // Actions
  setRecordingState: (isRecording: boolean, isPaused?: boolean) => void;
  setQuality: (quality: VideoQuality) => void;
  updateRecordingConfig: (config: Partial<RecordingConfig>) => void;
  
  // Webcam actions
  setWebcamEnabled: (enabled: boolean) => void;
  setWebcamPosition: (position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left') => void;
  setWebcamSize: (size: 'small' | 'medium' | 'large') => void;
  setHardwareInfo: (info: HardwareInfo) => void;
  setScreenStream: (stream?: MediaStream) => void;
  setWebcamStream: (stream?: MediaStream) => void;
  resetStreams: () => void;
}

const defaultRecordingConfig: RecordingConfig = {
  quality: '1080p',
  includeWebcam: false,
  webcamPosition: 'top-right',
  primaryFeed: 'screen',
  outputPath: '',
  fileName: ''
};

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state
  isRecording: false,
  isPaused: false,
  currentQuality: '1080p',
  recordingConfig: defaultRecordingConfig,
  
  // Webcam initial state
  webcamEnabled: false,
  webcamPosition: 'top-right',
  webcamSize: 'medium',
  
  // Actions
  setRecordingState: (isRecording: boolean, isPaused: boolean = false) => {
    const updates: Partial<AppState> = { isRecording, isPaused };
    
    if (isRecording && !get().isRecording) {
      updates.recordingStartTime = new Date();
    } else if (!isRecording) {
      updates.recordingStartTime = undefined;
    }
    
    set(updates);
  },
  
  setQuality: (quality: VideoQuality) => set({ 
    currentQuality: quality,
    recordingConfig: { ...get().recordingConfig, quality }
  }),
  
  updateRecordingConfig: (config: Partial<RecordingConfig>) => set({
    recordingConfig: { ...get().recordingConfig, ...config }
  }),
  
  // Webcam actions
  setWebcamEnabled: (webcamEnabled: boolean) => {
    set({ 
      webcamEnabled,
      recordingConfig: { ...get().recordingConfig, includeWebcam: webcamEnabled }
    });
  },
  
  setWebcamPosition: (webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left') => {
    set({ 
      webcamPosition,
      recordingConfig: { ...get().recordingConfig, webcamPosition }
    });
  },
  
  setWebcamSize: (webcamSize: 'small' | 'medium' | 'large') => set({ webcamSize }),
  
  setHardwareInfo: (hardwareInfo: HardwareInfo) => set({ hardwareInfo }),
  
  setScreenStream: (screenStream?: MediaStream) => set({ screenStream }),
  
  setWebcamStream: (webcamStream?: MediaStream) => set({ webcamStream }),
  
  resetStreams: () => {
    const { screenStream, webcamStream } = get();
    
    // Stop existing streams
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
    }
    if (webcamStream) {
      webcamStream.getTracks().forEach(track => track.stop());
    }
    
    set({ screenStream: undefined, webcamStream: undefined });
  }
}));