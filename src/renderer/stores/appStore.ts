import { create } from 'zustand';
import { VideoQuality, VideoFormat, RecordingConfig, HardwareInfo } from '../types';
import { WebcamStyle, DEFAULT_WEBCAM_STYLE } from '../services/WebcamStyleService';
import { WebcamPosition } from '../../types/RecordingUI';

interface AppState {
  // Recording state
  isRecording: boolean;
  isPaused: boolean;
  recordingStartTime?: Date;
  
  // Configuration
  currentQuality: VideoQuality;
  currentFormat: VideoFormat;
  recordingConfig: RecordingConfig;
  
  // Webcam settings
  webcamEnabled: boolean;
  webcamPosition: WebcamPosition;
  webcamSize: 'small' | 'medium' | 'large';
  webcamStyle: WebcamStyle;
  
  // Audio settings
  microphoneEnabled: boolean;
  
  // Demo settings - UI visibility in recordings
  showControlsInRecording: boolean;
  showSpeakerNotesInRecording: boolean;
  showAreaSelectorInRecording: boolean;
  
  // Hardware info
  hardwareInfo?: HardwareInfo;
  
  // Streams
  screenStream?: MediaStream;
  webcamStream?: MediaStream;
  microphoneStream?: MediaStream;
  
  // Actions
  setRecordingState: (isRecording: boolean, isPaused?: boolean) => void;
  setQuality: (quality: VideoQuality) => void;
  setFormat: (format: VideoFormat) => void;
  updateRecordingConfig: (config: Partial<RecordingConfig>) => void;
  
  // Webcam actions
  setWebcamEnabled: (enabled: boolean) => void;
  setWebcamPosition: (position: WebcamPosition) => void;
  setWebcamSize: (size: 'small' | 'medium' | 'large') => void;
  setWebcamStyle: (style: WebcamStyle) => void;
  
  // Audio actions
  setMicrophoneEnabled: (enabled: boolean) => void;
  
  // Demo settings actions
  setShowControlsInRecording: (show: boolean) => void;
  setShowSpeakerNotesInRecording: (show: boolean) => void;
  setShowAreaSelectorInRecording: (show: boolean) => void;
  
  setHardwareInfo: (info: HardwareInfo) => void;
  setScreenStream: (stream?: MediaStream) => void;
  setWebcamStream: (stream?: MediaStream) => void;
  setMicrophoneStream: (stream?: MediaStream) => void;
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
  currentFormat: 'webm',
  recordingConfig: defaultRecordingConfig,
  
  // Webcam initial state
  webcamEnabled: false,
  webcamPosition: 'top-right',
  webcamSize: 'medium',
  webcamStyle: DEFAULT_WEBCAM_STYLE,
  
  // Audio initial state
  microphoneEnabled: true, // Enable microphone by default
  
  // Demo settings initial state - all UI elements hidden by default
  showControlsInRecording: false,
  showSpeakerNotesInRecording: false,
  showAreaSelectorInRecording: false,
  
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
  
  setFormat: (format: VideoFormat) => set({ currentFormat: format }),
  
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
  
  setWebcamPosition: (webcamPosition: WebcamPosition) => {
    set({ 
      webcamPosition,
      recordingConfig: { ...get().recordingConfig, webcamPosition }
    });
  },
  
  setWebcamSize: (webcamSize: 'small' | 'medium' | 'large') => set({ webcamSize }),
  
  setWebcamStyle: (webcamStyle: WebcamStyle) => set({ webcamStyle }),
  
  // Audio actions
  setMicrophoneEnabled: (microphoneEnabled: boolean) => set({ microphoneEnabled }),
  
  // Demo settings actions
  setShowControlsInRecording: (showControlsInRecording: boolean) => set({ showControlsInRecording }),
  setShowSpeakerNotesInRecording: (showSpeakerNotesInRecording: boolean) => set({ showSpeakerNotesInRecording }),
  setShowAreaSelectorInRecording: (showAreaSelectorInRecording: boolean) => set({ showAreaSelectorInRecording }),
  
  setHardwareInfo: (hardwareInfo: HardwareInfo) => set({ hardwareInfo }),
  
  setScreenStream: (screenStream?: MediaStream) => set({ screenStream }),
  
  setWebcamStream: (webcamStream?: MediaStream) => set({ webcamStream }),
  
  setMicrophoneStream: (microphoneStream?: MediaStream) => set({ microphoneStream }),
  
  resetStreams: () => {
    const { screenStream, webcamStream, microphoneStream } = get();
    
    // Stop existing streams
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
    }
    if (webcamStream) {
      webcamStream.getTracks().forEach(track => track.stop());
    }
    if (microphoneStream) {
      microphoneStream.getTracks().forEach(track => track.stop());
    }
    
    set({ screenStream: undefined, webcamStream: undefined, microphoneStream: undefined });
  }
}));