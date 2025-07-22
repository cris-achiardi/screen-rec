import React from 'react';
import { useAppStore } from '../stores/appStore';
import { useRecording } from '../hooks/useRecording';
import { Video, VideoOff, Move, RotateCcw } from 'lucide-react';

interface WebcamControlsProps {
  className?: string;
}

export const WebcamControls: React.FC<WebcamControlsProps> = ({ className = '' }) => {
  const {
    webcamEnabled,
    webcamPosition,
    webcamSize,
    isRecording,
    setWebcamEnabled,
    setWebcamPosition,
    setWebcamSize
  } = useAppStore();
  
  const { updateCompositionSettings } = useRecording();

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

  const getPositionDisplay = () => {
    return webcamPosition.split('-').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const getSizeDisplay = () => {
    return webcamSize.charAt(0).toUpperCase() + webcamSize.slice(1);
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
              onChange={(e) => setWebcamEnabled(e.target.checked)}
              disabled={isRecording}
              className="sr-only"
            />
            <div className={`w-12 h-6 rounded-full transition-colors ${
              webcamEnabled ? 'bg-green-500' : 'bg-gray-600'
            } ${isRecording ? 'opacity-50' : ''}`}>
              <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform ${
                webcamEnabled ? 'translate-x-6' : 'translate-x-0.5'
              } translate-y-0.5`} />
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
            {getPositionDisplay()} • {getSizeDisplay()}
          </span>
        )}
      </div>

      {/* Webcam Position & Size Controls - Only show when webcam is enabled and not recording */}
      {webcamEnabled && !isRecording && (
        <div className="grid grid-cols-2 gap-3">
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
        </div>
      )}

      {/* Webcam Disabled Message */}
      {!webcamEnabled && (
        <p className="text-xs text-gray-500 italic">
          Enable webcam to record picture-in-picture overlay
        </p>
      )}

      {/* Recording Disabled Message */}
      {webcamEnabled && isRecording && (
        <p className="text-xs text-yellow-400 italic">
          Webcam settings locked during recording
        </p>
      )}
    </div>
  );
};

export default WebcamControls;