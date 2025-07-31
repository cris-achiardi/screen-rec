import { useState, useCallback } from 'react';
import { useAppStore } from '../stores/appStore';
import { CaptureService } from '../services/CaptureService';
import { RecordingService } from '../services/RecordingService';
import { FileService } from '../services/FileService';
// import { StreamComposer } from '../services/StreamComposer';
// import { GPUComposer } from '../services/GPUComposer';
// import { SeparateRecordingService } from '../services/SeparateRecordingService';
// import { OfflineCompositionService } from '../services/OfflineCompositionService';
import { ComposedRecordingService } from '../services/ComposedRecordingService';
import { WebcamStyle } from '../services/WebcamStyleService';
import { DesktopSource } from '../types';

export const useRecording = () => {
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  
  const {
    isRecording,
    isPaused,
    currentQuality,
    currentFormat,
    recordingConfig,
    webcamEnabled,
    webcamPosition,
    webcamSize,
    webcamStyle,
    screenStream,
    webcamStream,
    microphoneStream,
    setRecordingState,
    setScreenStream,
    setWebcamStream,
    setMicrophoneStream,
    resetStreams
  } = useAppStore();
  
  const captureService = CaptureService.getInstance();
  const recordingService = RecordingService.getInstance();
  const fileService = FileService.getInstance();
  
  // NEW STRATEGY: Real-time Composed Recording (True Loom-style)
  const composedRecordingService = ComposedRecordingService.getInstance();
  
  // Keep old services as fallback (if needed)
  // const separateRecordingService = SeparateRecordingService.getInstance();
  // const offlineCompositionService = OfflineCompositionService.getInstance();
  
  // Old compositors kept as reference but not actively used in separate recording strategy
  // const gpuComposer = GPUComposer.getInstance();
  // const streamComposer = StreamComposer.getInstance();
  
  // Log which strategy will be used
  console.log('🚀 Recording strategy: REAL-TIME COMPOSED RECORDING (True Loom-style) - UPDATED CODE');
  
  const startRecording = useCallback(async (source?: DesktopSource | string) => {
    if (isRecording) {
      setError('Recording is already in progress');
      return;
    }
    
    setError(null);
    setIsInitializing(true);
    
    try {
      // NEW REAL-TIME COMPOSED RECORDING STRATEGY - True Loom experience!
      console.log('🎬 Starting real-time composed recording strategy...');
      
      const effectiveQuality = currentQuality;
      
      // Handle both legacy string sourceId and new DesktopSource object
      const sourceId = typeof source === 'string' ? source : source?.id;
      const recordingArea = typeof source === 'object' ? source?.area : undefined;
      
      console.log('Starting screen capture with quality:', effectiveQuality, 'and sourceId:', sourceId);
      if (recordingArea) {
        console.log('📐 Custom recording area:', recordingArea);
      }
      
      const stream = await captureService.startScreenCapture(effectiveQuality, sourceId);
      setScreenStream(stream);
      
      // Capture microphone audio separately for mixing
      let currentMicrophoneStream = null;
      try {
        currentMicrophoneStream = await captureService.startMicrophoneCapture();
        setMicrophoneStream(currentMicrophoneStream);
        console.log('🎤 Microphone capture started for recording');
      } catch (error) {
        console.warn('⚠️ Failed to capture microphone:', error.message);
        // Continue without microphone - user might not have one or denied permission
      }
      
      // Use existing webcam stream if enabled (already started from toggle)
      let currentWebcamStream = null;
      if (webcamEnabled && webcamStream) {
        console.log('Using existing webcam stream for recording');
        currentWebcamStream = webcamStream;
      } else if (webcamEnabled && !webcamStream) {
        console.warn('⚠️ Webcam enabled but no stream available - continuing with screen-only recording');
        // This shouldn't happen with the new toggle logic, but handle it gracefully
        currentWebcamStream = null;
      }
      
      // Start REAL-TIME COMPOSED recording - single output like Loom!
      console.log('🚀 Starting real-time composition - one file output!');
      await composedRecordingService.startComposedRecording(
        stream,
        currentWebcamStream,
        {
          quality: effectiveQuality,
          webcamPosition,
          webcamSize,
          webcamStyle,
          format: currentFormat,
          recordingArea // Pass the custom area for cropping
        },
        currentMicrophoneStream
      );
      
      setRecordingState(true, false);
      
      console.log('Composed recording started successfully');
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('Failed to start recording:', errorMessage);
      setError(`Failed to start recording: ${errorMessage}`);
      
      // Cleanup on error - stop any ongoing composition
      try {
        if (composedRecordingService.isCurrentlyRecording()) {
          await composedRecordingService.stopComposedRecording();
        }
      } catch (cleanupError) {
        // Ignore errors during cleanup
        console.warn('Cleanup error:', cleanupError);
      }
      resetStreams();
      setRecordingState(false, false);
    } finally {
      setIsInitializing(false);
    }
  }, [isRecording, currentQuality, recordingConfig, webcamEnabled, webcamPosition, webcamSize, webcamStream, captureService, recordingService, composedRecordingService, setRecordingState, setScreenStream, setWebcamStream, setMicrophoneStream, resetStreams]);
  
  const stopRecording = useCallback(async () => {
    if (!isRecording) {
      setError('No recording in progress');
      return;
    }
    
    setError(null);
    
    try {
      console.log('🛑 Stopping composed recording...');
      
      // Stop composed recording and get the single combined blob
      const composedBlob = await composedRecordingService.stopComposedRecording();
      
      // Generate base filename with correct extension
      const baseName = fileService.generateFileName('screenrec', currentFormat);
      
      // Determine recording type for automatic saving
      const hasArea = composedRecordingService.hasAreaRecording();
      const recordingType = hasArea ? 'backup' : 'fullscreen';
      
      // Save the single combined file to appropriate directory
      const savedFileName = await fileService.saveRecording(composedBlob, baseName, recordingType);
      console.log(`✅ ${recordingType} recording auto-saved:`, savedFileName);
      console.log('🔍 About to check for area recording...');
      
      // ⚡ PHASE 3: Start background cropping if area recording
      try {
        // Check if the recording service has area recording data
        console.log('🔍 Calling hasAreaRecording()...');
        const hasArea = composedRecordingService.hasAreaRecording();
        console.log('🔍 Checking for area recording result:', hasArea);
        
        if (hasArea) {
          console.log('🎬 Starting background cropping for area recording');
          composedRecordingService.startBackgroundCropping(savedFileName);
        } else {
          console.log('📝 No area recording detected - skipping background cropping');
        }
      } catch (error) {
        console.error('❌ Error in background cropping check:', error);
      }
      
      // Stop all captures
      captureService.stopAllCaptures(screenStream, webcamStream, microphoneStream);
      resetStreams();
      setRecordingState(false, false);
      
      // Show success notification or update UI
      // TODO: Add notification system
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('Failed to stop recording:', errorMessage);
      setError(`Failed to stop recording: ${errorMessage}`);
    }
  }, [isRecording, composedRecordingService, fileService, screenStream, webcamStream, microphoneStream, captureService, resetStreams, setRecordingState]);
  
  const pauseRecording = useCallback(() => {
    if (!isRecording || isPaused) {
      setError('No active recording to pause');
      return;
    }
    
    try {
      composedRecordingService.pauseRecording();
      setRecordingState(true, true);
      console.log('Composed recording paused');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(`Failed to pause recording: ${errorMessage}`);
    }
  }, [isRecording, isPaused, composedRecordingService, setRecordingState]);
  
  const resumeRecording = useCallback(() => {
    if (!isRecording || !isPaused) {
      setError('No paused recording to resume');
      return;
    }
    
    try {
      composedRecordingService.resumeRecording();
      setRecordingState(true, false);
      console.log('Composed recording resumed');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(`Failed to resume recording: ${errorMessage}`);
    }
  }, [isRecording, isPaused, composedRecordingService, setRecordingState]);
  
  const checkPermissions = useCallback(async () => {
    try {
      const permissions = await captureService.checkPermissions();
      return permissions;
    } catch (err) {
      console.error('Failed to check permissions:', err);
      return { screen: false, webcam: false };
    }
  }, [captureService]);
  
  const clearError = useCallback(() => {
    setError(null);
  }, []);
  
  const toggleAudioMute = useCallback((audioType: 'mic' | 'system') => {
    if (isRecording && composedRecordingService.isCurrentlyRecording()) {
      composedRecordingService.toggleAudioMute(audioType);
      console.log(`🔊 Toggled ${audioType} mute`);
    } else {
      console.warn(`⚠️ Cannot toggle ${audioType} mute - not recording`);
    }
  }, [isRecording, composedRecordingService]);
  
  const updateCompositionSettings = useCallback(() => {
    // For real-time composed recording, update settings immediately
    if (isRecording && composedRecordingService.isCurrentlyRecording()) {
      console.log('📝 Updating real-time composition settings:', {
        webcamPosition,
        webcamSize,
        webcamStyle: webcamStyle.shape
      });
      
      // Update webcam style in real-time during recording
      composedRecordingService.updateWebcamStyle(webcamStyle);
    }
  }, [isRecording, webcamPosition, webcamSize, webcamStyle, composedRecordingService]);

  // Get current recording status for external systems
  const getRecordingStatus = useCallback(() => {
    return {
      isRecording,
      isPaused,
      isInitializing,
      hasUIOverlays: isRecording && composedRecordingService.isCurrentlyRecording(),
      error
    };
  }, [isRecording, isPaused, isInitializing, error, composedRecordingService]);

  // Real-time webcam style update function
  const updateWebcamStyleDuringRecording = useCallback((newStyle: WebcamStyle) => {
    if (isRecording && composedRecordingService.isCurrentlyRecording()) {
      composedRecordingService.updateWebcamStyle(newStyle);
      console.log('🎨 Webcam style updated during recording:', newStyle.shape);
    }
  }, [isRecording, composedRecordingService]);
  
  return {
    // State
    isRecording,
    isPaused,
    isInitializing,
    error,
    
    // Actions
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    checkPermissions,
    clearError,
    toggleAudioMute,
    updateCompositionSettings,
    updateWebcamStyleDuringRecording,
    getRecordingStatus,
    
    // Utils
    formatFileSize: fileService.formatFileSize,
    getSupportedMimeTypes: recordingService.getSupportedMimeTypes
  };
};