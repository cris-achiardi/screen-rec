import React, { useState } from 'react';
import { useAppStore } from '../stores/appStore';
import { CaptureService } from '../services/CaptureService';
import { WEBCAM_STYLE_PRESETS } from '../services/WebcamStyleService';
import { WindowManagerBridge } from '../services/WindowManagerBridge';
import { Video, VideoOff, Move, RotateCcw, Square, Circle } from 'lucide-react';

interface WebcamControlsProps {
  className?: string;
}

export const WebcamControls: React.FC<WebcamControlsProps> = ({ className = '' }) => {
  const {
    webcamEnabled,
    webcamPosition,
    webcamSize,
    webcamStyle,
    webcamStream,
    isRecording,
    setWebcamEnabled,
    setWebcamPosition,
    setWebcamSize,
    setWebcamStyle,
    setWebcamStream
  } = useAppStore();

  const [isToggling, setIsToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captureService = CaptureService.getInstance();
  const windowManagerBridge = WindowManagerBridge.getInstance();

  const handleWebcamToggle = async (enabled: boolean) => {
    if (isRecording) return; // Don't allow toggle during recording
    
    setIsToggling(true);
    setError(null);

    try {
      if (enabled) {
        console.log('🎥 Requesting webcam permissions...');
        
        // First request proper macOS permissions through main process
        const cameraGranted = await window.electronAPI.requestCameraPermission();
        const microphoneGranted = await window.electronAPI.requestMicrophonePermission();
        
        if (!cameraGranted) {
          throw new Error('Camera permission denied. Please enable in System Preferences.');
        }
        
        if (!microphoneGranted) {
          throw new Error('Microphone permission denied. Please enable in System Preferences.');
        }
        
        // Now request the actual stream
        const stream = await captureService.startWebcamCapture();
        setWebcamStream(stream);
        setWebcamEnabled(true);
        
        // Create floating webcam preview window
        try {
          await windowManagerBridge.createWebcamPreview();
          console.log('✅ Floating webcam preview created');
        } catch (previewError) {
          console.warn('⚠️ Could not create webcam preview:', previewError);
          // Continue anyway - this is not critical
        }
        
        console.log('✅ Webcam permissions granted and stream started');
      } else {
        console.log('🎥 Disabling webcam...');
        // Stop existing webcam stream
        if (webcamStream) {
          captureService.stopWebcamCapture(webcamStream);
        }
        setWebcamStream(null);
        setWebcamEnabled(false);
        
        // Close floating webcam preview window
        try {
          windowManagerBridge.closeWebcamPreview();
          console.log('✅ Floating webcam preview closed');
        } catch (closeError) {
          console.warn('⚠️ Could not close webcam preview:', closeError);
          // Continue anyway - this is not critical
        }
        
        console.log('✅ Webcam disabled and stream stopped');
      }
    } catch (error) {
      console.error('❌ Webcam toggle failed:', error);
      setError(error instanceof Error ? error.message : 'Failed to access webcam');
      setWebcamEnabled(false);
      setWebcamStream(null);
    } finally {
      setIsToggling(false);
    }
  };

  const cyclePosition = () => {
    const positions: Array<'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'> = 
      ['top-right', 'top-left', 'bottom-left', 'bottom-right'];
    const currentIndex = positions.indexOf(webcamPosition);
    const nextIndex = (currentIndex + 1) % positions.length;
    const newPosition = positions[nextIndex];
    setWebcamPosition(newPosition);
    
    // Notify WindowManager about position change for preview window
    if (window.electronAPI?.sendWebcamPositionChange) {
      window.electronAPI.sendWebcamPositionChange(newPosition);
    }
  };

  const cycleSize = () => {
    const sizes: Array<'small' | 'medium' | 'large'> = ['small', 'medium', 'large'];
    const currentIndex = sizes.indexOf(webcamSize);
    const nextIndex = (currentIndex + 1) % sizes.length;
    const newSize = sizes[nextIndex];
    setWebcamSize(newSize);
    
    // Notify WindowManager about size change for preview window
    if (window.electronAPI?.sendWebcamSizeChange) {
      window.electronAPI.sendWebcamSizeChange(newSize);
    }
  };

  const getPositionDisplay = () => {
    return webcamPosition.split('-').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const getSizeDisplay = () => {
    return webcamSize.charAt(0).toUpperCase() + webcamSize.slice(1);
  };

  const cycleStyle = () => {
    const styles = Object.keys(WEBCAM_STYLE_PRESETS) as Array<keyof typeof WEBCAM_STYLE_PRESETS>;
    const currentIndex = styles.findIndex(style => style === webcamStyle.shape);
    const nextIndex = (currentIndex + 1) % styles.length;
    const nextStyleKey = styles[nextIndex];
    const newStyle = WEBCAM_STYLE_PRESETS[nextStyleKey];
    setWebcamStyle(newStyle);
    
    // Notify WindowManager about shape change for preview window
    if (window.electronAPI?.sendWebcamShapeChange) {
      window.electronAPI.sendWebcamShapeChange(newStyle.shape);
    }
  };

  const getStyleDisplay = () => {
    return webcamStyle.shape === 'rounded-square' ? 'Square' : 'Circle';
  };

  const getStyleIcon = () => {
    return webcamStyle.shape === 'rounded-square' ? Square : Circle;
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Webcam Toggle */}
      <div className="flex items-center justify-between">
        <label className="flex items-center space-x-3 cursor-pointer">
          <div className="relative">
            <input
              type="checkbox"
              checked={webcamEnabled}
              onChange={(e) => handleWebcamToggle(e.target.checked)}
              disabled={isRecording || isToggling}
              className="sr-only"
            />
            <div className={`w-12 h-6 rounded-full transition-colors ${
              webcamEnabled ? 'bg-green-500' : 'bg-gray-600'
            } ${isRecording || isToggling ? 'opacity-50' : ''}`}>
              <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform ${
                webcamEnabled ? 'translate-x-6' : 'translate-x-0.5'
              } translate-y-0.5 ${isToggling ? 'animate-pulse' : ''}`} />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {webcamEnabled ? (
              <Video size={16} className="text-green-500" />
            ) : (
              <VideoOff size={16} className="text-gray-400" />
            )}
            <span className="text-sm font-medium text-white">
              Include Webcam
            </span>
          </div>
        </label>
        
        {webcamEnabled && (
          <span className="text-xs text-gray-400 bg-gray-800 px-2 py-1 rounded">
            {getPositionDisplay()} • {getSizeDisplay()} • {getStyleDisplay()}
          </span>
        )}
      </div>

      {/* Webcam Position, Size & Style Controls - TEMPORARY: Show during recording for design testing */}
      {webcamEnabled && (
        <div className="grid grid-cols-3 gap-2">
          {/* Position Control */}
          <button
            onClick={cyclePosition}
            className="flex items-center justify-center space-x-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-sm"
          >
            <Move size={14} />
            <span>{getPositionDisplay()}</span>
          </button>

          {/* Size Control */}
          <button
            onClick={cycleSize}
            className="flex items-center justify-center space-x-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-sm"
          >
            <RotateCcw size={14} />
            <span>{getSizeDisplay()}</span>
          </button>

          {/* Style Control */}
          <button
            onClick={cycleStyle}
            className="flex items-center justify-center space-x-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-sm"
          >
            {React.createElement(getStyleIcon(), { size: 14 })}
            <span>{getStyleDisplay()}</span>
          </button>
        </div>
      )}

      {/* Loading Message */}
      {isToggling && (
        <p className="text-xs text-blue-400 italic">
          {webcamEnabled ? 'Stopping webcam...' : 'Requesting webcam permissions...'}
        </p>
      )}

      {/* Error Message */}
      {error && (
        <p className="text-xs text-red-400 italic">
          {error}
        </p>
      )}

      {/* Webcam Disabled Message */}
      {!webcamEnabled && !isToggling && !error && (
        <p className="text-xs text-gray-500 italic">
          Enable webcam to record picture-in-picture overlay
        </p>
      )}

      {/* Recording Disabled Message - TEMPORARY: Removed for design testing */}
      {/* {webcamEnabled && isRecording && (
        <p className="text-xs text-yellow-400 italic">
          Webcam settings locked during recording
        </p>
      )} */}
    </div>
  );
};

export default WebcamControls;