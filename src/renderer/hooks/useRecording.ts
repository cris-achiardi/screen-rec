import { useState, useCallback } from 'react';
import { useAppStore } from '../stores/appStore';
import { CaptureService } from '../services/CaptureService';
import { RecordingService } from '../services/RecordingService';
import { FileService } from '../services/FileService';
import { StreamComposer } from '../services/StreamComposer';
import { GPUComposer } from '../services/GPUComposer';

export const useRecording = () => {
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  
  const {
    isRecording,
    isPaused,
    currentQuality,
    recordingConfig,
    webcamEnabled,
    webcamPosition,
    webcamSize,
    screenStream,
    webcamStream,
    setRecordingState,
    setScreenStream,
    setWebcamStream,
    resetStreams
  } = useAppStore();
  
  const captureService = CaptureService.getInstance();
  const recordingService = RecordingService.getInstance();
  const fileService = FileService.getInstance();
  
  // Try GPU composer first, fallback to CPU composer
  const gpuComposer = GPUComposer.getInstance();
  const streamComposer = StreamComposer.getInstance();
  const useGPU = gpuComposer.isGPUSupported();
  
  const startRecording = useCallback(async (sourceId?: string) => {
    if (isRecording) {
      setError('Recording is already in progress');
      return;
    }
    
    setError(null);
    setIsInitializing(true);
    
    try {
      // Start screen capture
      console.log('Starting screen capture with quality:', currentQuality, 'and sourceId:', sourceId);
      const stream = await captureService.startScreenCapture(currentQuality, sourceId);
      setScreenStream(stream);
      
      // Start webcam if enabled and not already started
      if (webcamEnabled && !webcamStream) {
        console.log('Starting webcam capture for recording...');
        const newWebcamStream = await captureService.startWebcamCapture();
        setWebcamStream(newWebcamStream);
      }
      
      // Compose streams if webcam is enabled
      let finalStream = stream;
      
      if (webcamEnabled) {
        const currentWebcamStream = webcamStream || (await captureService.startWebcamCapture());
        if (!webcamStream) {
          setWebcamStream(currentWebcamStream);
        }
        
        if (useGPU) {
          console.log('Composing screen and webcam streams with GPU acceleration...');
          finalStream = await gpuComposer.composeStreams(
            stream,
            currentWebcamStream,
            {
              quality: currentQuality,
              webcamPosition,
              webcamSize,
              webcamEnabled: true
            }
          );
          console.log('GPU stream composition completed');
        } else {
          console.log('Composing screen and webcam streams with CPU fallback...');
          finalStream = await streamComposer.composeStreams(
            stream,
            currentWebcamStream,
            {
              quality: currentQuality,
              webcamPosition,
              webcamSize,
              webcamEnabled: true
            }
          );
          console.log('CPU stream composition completed');
        }
      } else {
        console.log('Using screen stream only (no webcam)');
      }
      
      // Start recording with composed or screen-only stream
      console.log('Starting recording...');
      await recordingService.startRecording(finalStream, { ...recordingConfig, quality: currentQuality });
      setRecordingState(true, false);
      
      console.log('Recording started successfully');
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('Failed to start recording:', errorMessage);
      setError(`Failed to start recording: ${errorMessage}`);
      
      // Cleanup on error
      if (useGPU) {
        gpuComposer.stopComposition();
      } else {
        streamComposer.stopComposition();
      }
      resetStreams();
      setRecordingState(false, false);
    } finally {
      setIsInitializing(false);
    }
  }, [isRecording, currentQuality, recordingConfig, webcamEnabled, webcamPosition, webcamSize, webcamStream, captureService, recordingService, streamComposer, setRecordingState, setScreenStream, setWebcamStream, resetStreams]);
  
  const stopRecording = useCallback(async () => {
    if (!isRecording) {
      setError('No recording in progress');
      return;
    }
    
    setError(null);
    
    try {
      console.log('Stopping recording...');
      
      // Stop recording and get the blob
      const recordingBlob = await recordingService.stopRecording();
      
      // Save the file
      const fileName = fileService.generateFileName('screenrec');
      const savedFileName = await fileService.saveRecording(recordingBlob, fileName);
      
      console.log('Recording saved:', savedFileName);
      
      // Stop stream composition
      if (useGPU) {
        gpuComposer.stopComposition();
      } else {
        streamComposer.stopComposition();
      }
      
      // Stop all captures
      captureService.stopAllCaptures(screenStream, webcamStream);
      resetStreams();
      setRecordingState(false, false);
      
      // Show success notification or update UI
      // TODO: Add notification system
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('Failed to stop recording:', errorMessage);
      setError(`Failed to stop recording: ${errorMessage}`);
    }
  }, [isRecording, recordingService, fileService, screenStream, webcamStream, captureService, resetStreams, setRecordingState]);
  
  const pauseRecording = useCallback(() => {
    if (!isRecording || isPaused) {
      setError('No active recording to pause');
      return;
    }
    
    try {
      recordingService.pauseRecording();
      setRecordingState(true, true);
      console.log('Recording paused');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(`Failed to pause recording: ${errorMessage}`);
    }
  }, [isRecording, isPaused, recordingService, setRecordingState]);
  
  const resumeRecording = useCallback(() => {
    if (!isRecording || !isPaused) {
      setError('No paused recording to resume');
      return;
    }
    
    try {
      recordingService.resumeRecording();
      setRecordingState(true, false);
      console.log('Recording resumed');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(`Failed to resume recording: ${errorMessage}`);
    }
  }, [isRecording, isPaused, recordingService, setRecordingState]);
  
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
  
  const updateCompositionSettings = useCallback(() => {
    if (isRecording && webcamEnabled) {
      if (useGPU) {
        gpuComposer.updateSettings({
          quality: currentQuality,
          webcamPosition,
          webcamSize,
          webcamEnabled: true
        });
      } else {
        streamComposer.updateSettings({
          quality: currentQuality,
          webcamPosition,
          webcamSize,
          webcamEnabled: true
        });
      }
    }
  }, [isRecording, webcamEnabled, currentQuality, webcamPosition, webcamSize, useGPU, gpuComposer, streamComposer]);
  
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
    updateCompositionSettings,
    
    // Utils
    formatFileSize: fileService.formatFileSize,
    getSupportedMimeTypes: recordingService.getSupportedMimeTypes
  };
};