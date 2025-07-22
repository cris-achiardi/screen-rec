import { useState, useCallback } from 'react';
import { useAppStore } from '../stores/appStore';
import { CaptureService } from '../services/CaptureService';
import { RecordingService } from '../services/RecordingService';
import { FileService } from '../services/FileService';

export const useRecording = () => {
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  
  const {
    isRecording,
    isPaused,
    currentQuality,
    recordingConfig,
    webcamEnabled,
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
      
      // Use existing webcam stream if already active
      if (webcamEnabled && webcamStream) {
        console.log('Using existing webcam stream for recording');
        // TODO: Combine streams based on layout
        // For now, just use screen stream for recording
      }
      
      // Start recording
      console.log('Starting recording...');
      await recordingService.startRecording(stream, { ...recordingConfig, quality: currentQuality });
      setRecordingState(true, false);
      
      console.log('Recording started successfully');
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('Failed to start recording:', errorMessage);
      setError(`Failed to start recording: ${errorMessage}`);
      
      // Cleanup on error
      resetStreams();
      setRecordingState(false, false);
    } finally {
      setIsInitializing(false);
    }
  }, [isRecording, currentQuality, recordingConfig, webcamEnabled, webcamStream, captureService, recordingService, setRecordingState, setScreenStream, setWebcamStream, resetStreams]);
  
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
    
    // Utils
    formatFileSize: fileService.formatFileSize,
    getSupportedMimeTypes: recordingService.getSupportedMimeTypes
  };
};