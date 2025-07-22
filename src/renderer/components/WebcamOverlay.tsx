import React, { useRef, useEffect, useState } from 'react';
import { useAppStore } from '../stores/appStore';
import { useRecording } from '../hooks/useRecording';
import { CaptureService } from '../services/CaptureService';
import { Video, VideoOff, Move, RotateCcw, X } from 'lucide-react';

interface WebcamOverlayProps {
  isVisible: boolean;
  onClose?: () => void;
}

export const WebcamOverlay: React.FC<WebcamOverlayProps> = ({ isVisible, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const {
    webcamEnabled,
    webcamPosition,
    webcamSize,
    webcamStream,
    setWebcamEnabled,
    setWebcamPosition,
    setWebcamSize,
    setWebcamStream
  } = useAppStore();
  
  const { updateCompositionSettings } = useRecording();
  const captureService = CaptureService.getInstance();

  // Start webcam when component mounts or webcam is enabled
  useEffect(() => {
    if (webcamEnabled && !webcamStream && isVisible) {
      startWebcam();
    } else if (!webcamEnabled && webcamStream) {
      stopWebcam();
    }
  }, [webcamEnabled, isVisible]);

  // Update video element when stream changes
  useEffect(() => {
    if (videoRef.current && webcamStream) {
      videoRef.current.srcObject = webcamStream;
      setStream(webcamStream);
    }
  }, [webcamStream]);

  const startWebcam = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Starting webcam capture...');
      const webcamStream = await captureService.startWebcamCapture();
      setWebcamStream(webcamStream);
      console.log('Webcam capture started successfully');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start webcam';
      console.error('Failed to start webcam:', errorMessage);
      setError(errorMessage);
      setWebcamEnabled(false);
    } finally {
      setIsLoading(false);
    }
  };

  const stopWebcam = () => {
    if (webcamStream) {
      captureService.stopWebcamCapture(webcamStream);
      setWebcamStream(undefined);
      setStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const toggleWebcam = () => {
    setWebcamEnabled(!webcamEnabled);
  };

  const cyclePosition = () => {
    const positions: Array<'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'> = 
      ['top-right', 'top-left', 'bottom-left', 'bottom-right'];
    const currentIndex = positions.indexOf(webcamPosition);
    const nextIndex = (currentIndex + 1) % positions.length;
    setWebcamPosition(positions[nextIndex]);
    
    // Update composition if recording
    setTimeout(updateCompositionSettings, 0);
  };

  const cycleSize = () => {
    const sizes: Array<'small' | 'medium' | 'large'> = ['small', 'medium', 'large'];
    const currentIndex = sizes.indexOf(webcamSize);
    const nextIndex = (currentIndex + 1) % sizes.length;
    setWebcamSize(sizes[nextIndex]);
    
    // Update composition if recording
    setTimeout(updateCompositionSettings, 0);
  };

  const getPositionClasses = () => {
    const base = 'fixed z-30 transition-all duration-300';
    switch (webcamPosition) {
      case 'top-right':
        return `${base} top-4 right-4`;
      case 'top-left':
        return `${base} top-4 left-4`;
      case 'bottom-right':
        return `${base} bottom-4 right-4`;
      case 'bottom-left':
        return `${base} bottom-4 left-4`;
      default:
        return `${base} top-4 right-4`;
    }
  };

  const getSizeClasses = () => {
    switch (webcamSize) {
      case 'small':
        return 'w-32 h-24';
      case 'medium':
        return 'w-48 h-36';
      case 'large':
        return 'w-64 h-48';
      default:
        return 'w-48 h-36';
    }
  };

  if (!isVisible) return null;

  return (
    <div className={`${getPositionClasses()} ${getSizeClasses()}`}>
      {/* Webcam Container */}
      <div className={`bg-gray-800 rounded-lg overflow-hidden shadow-2xl border-2 ${
        webcamEnabled ? 'border-green-500' : 'border-gray-600'
      } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}>
        
        {/* Video Element */}
        {webcamEnabled && !error && (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)' }} // Mirror effect
          />
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="w-full h-full flex items-center justify-center bg-gray-800 p-4">
            <div className="text-center">
              <VideoOff size={24} className="text-red-400 mx-auto mb-2" />
              <p className="text-xs text-red-400">Webcam Error</p>
            </div>
          </div>
        )}

        {/* Disabled State */}
        {!webcamEnabled && !isLoading && (
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <div className="text-center">
              <VideoOff size={24} className="text-gray-400 mx-auto mb-2" />
              <p className="text-xs text-gray-400">Webcam Off</p>
            </div>
          </div>
        )}

        {/* Controls Overlay - Only show when not recording */}
        <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <div className="flex space-x-2">
            {/* Toggle Webcam */}
            <button
              onClick={toggleWebcam}
              className={`p-2 rounded-full ${
                webcamEnabled ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'
              } transition-colors`}
              title={webcamEnabled ? 'Turn off webcam' : 'Turn on webcam'}
            >
              {webcamEnabled ? <VideoOff size={16} /> : <Video size={16} />}
            </button>

            {/* Cycle Position */}
            <button
              onClick={cyclePosition}
              className="p-2 rounded-full bg-blue-500 hover:bg-blue-600 transition-colors"
              title="Change position"
            >
              <Move size={16} />
            </button>

            {/* Cycle Size */}
            <button
              onClick={cycleSize}
              className="p-2 rounded-full bg-purple-500 hover:bg-purple-600 transition-colors"
              title="Change size"
            >
              <RotateCcw size={16} />
            </button>

            {/* Close */}
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-gray-500 hover:bg-gray-600 transition-colors"
                title="Close webcam preview"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Position Indicator */}
        <div className="absolute top-1 left-1 bg-black/70 text-white text-xs px-2 py-1 rounded">
          {webcamPosition.replace('-', ' ')} • {webcamSize}
        </div>
      </div>
    </div>
  );
};

export default WebcamOverlay;