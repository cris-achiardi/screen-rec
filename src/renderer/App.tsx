import React, { useState, useEffect } from 'react';
import { useRecording } from './hooks/useRecording';
import { useAppStore } from './stores/appStore';
import SourceSelector from './components/SourceSelector';
import WebcamControls from './components/WebcamControls';
import { DesktopSource } from './types';
import { Play, Square, Pause, Settings, AlertCircle, FileText } from 'lucide-react';
import { WindowManagerBridge } from './services/WindowManagerBridge';

const App: React.FC = () => {
  const [showSettings, setShowSettings] = useState(false);
  const [showSourceSelector, setShowSourceSelector] = useState(false);
  const [showWebcamPreview, setShowWebcamPreview] = useState(true);
  const [speakerNotesOpen, setSpeakerNotesOpen] = useState(false);
  const { 
    currentQuality, 
    setQuality, 
    currentFormat, 
    setFormat, 
    webcamEnabled,
    showControlsInRecording,
    showSpeakerNotesInRecording,
    showAreaSelectorInRecording,
    setShowControlsInRecording,
    setShowSpeakerNotesInRecording,
    setShowAreaSelectorInRecording
  } = useAppStore();
  
  const windowManager = WindowManagerBridge.getInstance();
  
  const {
    isRecording,
    isPaused,
    isInitializing,
    error,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    clearError,
    toggleAudioMute
  } = useRecording();

  // Clear error after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(clearError, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  // Setup IPC listeners for recording controls from overlay
  useEffect(() => {
    const { ipcRenderer } = window.require('electron');

    const handleOverlayStop = () => {
      console.log('🛑 Stop recording requested from recording overlay');
      stopRecording();
    };

    const handleOverlayPause = () => {
      console.log('⏸️ Pause/Resume recording requested from recording overlay');
      if (isPaused) {
        resumeRecording();
      } else {
        pauseRecording();
      }
    };

    const handleOverlayAudioToggle = (event: any, audioType: 'mic' | 'system') => {
      console.log(`🔊 Audio toggle requested from overlay: ${audioType} - ignoring (handled by overlay)`);
      // Don't call toggleAudioMute here - it's already handled by the overlay
      // This prevents double-toggling
    };


    const handleWebcamSizeChange = (event: any, size: string) => {
      console.log(`📹 Webcam size change from overlay: ${size}`);
      // This is already handled by the store and WebcamControls  
    };

    // Register IPC listeners
    ipcRenderer.on('recording-controls:stop', handleOverlayStop);
    ipcRenderer.on('recording-controls:pause', handleOverlayPause);
    ipcRenderer.on('recording-controls:audio-toggle', handleOverlayAudioToggle);
    ipcRenderer.on('recording-controls:webcam-size-change', handleWebcamSizeChange);

    // Cleanup IPC listeners on unmount
    return () => {
      ipcRenderer.removeListener('recording-controls:stop', handleOverlayStop);
      ipcRenderer.removeListener('recording-controls:pause', handleOverlayPause);
      ipcRenderer.removeListener('recording-controls:audio-toggle', handleOverlayAudioToggle);
      ipcRenderer.removeListener('recording-controls:webcam-size-change', handleWebcamSizeChange);
    };
  }, [stopRecording, pauseRecording, resumeRecording, isPaused, toggleAudioMute]);

  const handleStartStop = () => {
    if (isRecording) {
      stopRecording();
    } else {
      // Show source selector instead of immediately starting recording
      setShowSourceSelector(true);
    }
  };

  const handleSourceSelected = (source: DesktopSource) => {
    setShowSourceSelector(false);
    startRecording(source);
  };

  const handleSourceSelectionCancelled = () => {
    setShowSourceSelector(false);
  };

  const handlePauseResume = () => {
    if (isPaused) {
      resumeRecording();
    } else {
      pauseRecording();
    }
  };

  const getRecordingButtonText = () => {
    if (isInitializing) return 'Initializing...';
    if (isRecording && isPaused) return 'Resume';
    if (isRecording) return 'Stop Recording';
    return 'Start Recording';
  };

  const getRecordingButtonIcon = () => {
    if (isRecording && !isPaused) return <Square size={16} />;
    return <Play size={16} />;
  };

  const handleToggleSpeakerNotes = async () => {
    try {
      if (speakerNotesOpen) {
        // Close Speaker Notes
        windowManager.closeSpeakerNotes();
        setSpeakerNotesOpen(false);
      } else {
        // Open Speaker Notes with demo settings
        const demoSettings = {
          showSpeakerNotesInRecording
        };
        await windowManager.createSpeakerNotes(demoSettings);
        setSpeakerNotesOpen(true);
      }
    } catch (error) {
      console.error('❌ Failed to toggle Speaker Notes:', error);
    }
  };

  // Check if Speaker Notes are already open on startup
  useEffect(() => {
    const checkSpeakerNotesStatus = async () => {
      try {
        const exists = await windowManager.hasSpeakerNotes();
        setSpeakerNotesOpen(exists);
      } catch (error) {
        console.warn('⚠️ Could not check Speaker Notes status:', error);
      }
    };
    
    checkSpeakerNotesStatus();
  }, [windowManager]);

  // Listen for Speaker Notes window being closed
  useEffect(() => {
    const { ipcRenderer } = window.require('electron');

    const handleSpeakerNotesClosed = () => {
      setSpeakerNotesOpen(false);
    };

    ipcRenderer.on('speaker-notes:closed', handleSpeakerNotesClosed);

    return () => {
      ipcRenderer.removeListener('speaker-notes:closed', handleSpeakerNotesClosed);
    };
  }, []);

  return (
    <div className="h-screen bg-gray-900 text-white flex flex-col">
      {/* Header */}
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-4xl font-bold mb-4">ScreenRec Pro</h1>
          <p className="text-gray-400 mb-8">Screen + Webcam Recording up to 4K</p>
          
          {/* Status Indicator */}
          {isRecording && (
            <div className="mb-6">
              <div className="flex items-center justify-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${isPaused ? 'bg-yellow-500' : 'bg-red-500 animate-pulse'}`} />
                <span className="text-sm text-gray-300">
                  {isPaused ? 'Recording Paused' : 'Recording...'}
                </span>
              </div>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="mb-6 p-4 bg-red-900/50 border border-red-700 rounded-lg">
              <div className="flex items-center space-x-2">
                <AlertCircle size={16} className="text-red-400" />
                <span className="text-sm text-red-200">{error}</span>
              </div>
            </div>
          )}

          {/* Main Controls */}
          <div className="space-y-4">
            {/* Start/Stop Button */}
            <button
              onClick={handleStartStop}
              disabled={isInitializing}
              className={`w-full px-8 py-3 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center space-x-2 ${
                isRecording && !isPaused
                  ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
                  : 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
              } ${isInitializing ? 'opacity-50 cursor-not-allowed' : ''} focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900`}
            >
              {getRecordingButtonIcon()}
              <span>{getRecordingButtonText()}</span>
            </button>

            {/* Pause/Resume Button - only show when recording */}
            {isRecording && !isInitializing && (
              <button
                onClick={handlePauseResume}
                className="w-full px-8 py-2 bg-yellow-600 hover:bg-yellow-700 rounded-lg font-semibold transition-colors flex items-center justify-center space-x-2 focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 focus:ring-offset-gray-900"
              >
                <Pause size={16} />
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            )}

            {/* Settings Button - only show when not recording */}
            {!isRecording && (
              <button
                onClick={() => setShowSettings(true)}
                className="w-full px-8 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold transition-colors flex items-center justify-center space-x-2 focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900"
              >
                <Settings size={16} />
                <span>Settings</span>
              </button>
            )}
          </div>

          {/* Quality Selector - only show when not recording */}
          {!isRecording && (
            <div className="mt-8">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Recording Quality
              </label>
              <div className="flex space-x-2">
                {['1080p', '2k', '4k'].map((quality) => (
                  <button
                    key={quality}
                    onClick={() => setQuality(quality as any)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      currentQuality === quality
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  >
                    {quality}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Format Selector - only show when not recording */}
          {!isRecording && (
            <div className="mt-8">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Video Format
              </label>
              <div className="flex space-x-2">
                {['webm', 'mp4'].map((format) => (
                  <button
                    key={format}
                    onClick={() => setFormat(format as any)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      currentFormat === format
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  >
                    {format.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Webcam Controls - only show when not recording */}
          {!isRecording && (
            <div className="mt-8">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Webcam Settings
              </label>
              <WebcamControls />
            </div>
          )}

          {/* Speaker Notes Controls */}
          <div className="mt-8">
            <label className="block text-sm font-medium text-gray-300 mb-3">
              Speaker Notes
            </label>
            <button
              onClick={handleToggleSpeakerNotes}
              className={`w-full px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center space-x-2 ${
                speakerNotesOpen
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              <FileText size={16} />
              <span>{speakerNotesOpen ? 'Close Speaker Notes' : 'Open Speaker Notes'}</span>
            </button>
            <p className="text-xs text-gray-500 mt-2">
              Floating notes visible to you, invisible in recordings
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 text-center text-xs text-gray-500">
        <p>100% Local Storage • No Cloud Upload • Privacy First</p>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-6">Demo Settings</h2>
            
            <div className="space-y-4">
              <p className="text-sm text-gray-400 mb-4">
                Control which UI elements are visible in screen recordings for demo purposes.
              </p>

              {/* Show Controls UI Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-gray-300">Show Controls UI</label>
                  <p className="text-xs text-gray-500">Recording controls visible in final video</p>
                </div>
                <button
                  onClick={() => setShowControlsInRecording(!showControlsInRecording)}
                  className="relative inline-flex items-center justify-center focus:outline-none transition-all duration-300 ease-in-out"
                  style={{
                    width: '56px',
                    height: '32px',
                    borderRadius: '16px',
                    backgroundColor: showControlsInRecording ? 'rgba(81, 70, 230, 0.2)' : '#e5e7eb',
                    border: 'none'
                  }}
                  aria-label={`Toggle controls UI visibility: ${showControlsInRecording ? 'On' : 'Off'}`}
                >
                  <span
                    className="absolute rounded-full transition-all duration-300 ease-in-out"
                    style={{
                      width: '24px',
                      height: '24px',
                      backgroundColor: showControlsInRecording ? '#5146E6' : '#9ca3af',
                      transform: showControlsInRecording ? 'translateX(12px)' : 'translateX(-12px)'
                    }}
                  />
                  <span className="sr-only">{showControlsInRecording ? 'On' : 'Off'}</span>
                </button>
              </div>

              {/* Show Speaker Notes Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-gray-300">Show Speaker Notes</label>
                  <p className="text-xs text-gray-500">Speaker Notes window visible in final video</p>
                </div>
                <button
                  onClick={() => setShowSpeakerNotesInRecording(!showSpeakerNotesInRecording)}
                  className="relative inline-flex items-center justify-center focus:outline-none transition-all duration-300 ease-in-out"
                  style={{
                    width: '56px',
                    height: '32px',
                    borderRadius: '16px',
                    backgroundColor: showSpeakerNotesInRecording ? 'rgba(81, 70, 230, 0.2)' : '#e5e7eb',
                    border: 'none'
                  }}
                  aria-label={`Toggle speaker notes visibility: ${showSpeakerNotesInRecording ? 'On' : 'Off'}`}
                >
                  <span
                    className="absolute rounded-full transition-all duration-300 ease-in-out"
                    style={{
                      width: '24px',
                      height: '24px',
                      backgroundColor: showSpeakerNotesInRecording ? '#5146E6' : '#9ca3af',
                      transform: showSpeakerNotesInRecording ? 'translateX(12px)' : 'translateX(-12px)'
                    }}
                  />
                  <span className="sr-only">{showSpeakerNotesInRecording ? 'On' : 'Off'}</span>
                </button>
              </div>

              {/* Show Area Selector Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-gray-300">Show Area Selector</label>
                  <p className="text-xs text-gray-500">Area selection overlay visible in final video</p>
                </div>
                <button
                  onClick={() => setShowAreaSelectorInRecording(!showAreaSelectorInRecording)}
                  className="relative inline-flex items-center justify-center focus:outline-none transition-all duration-300 ease-in-out"
                  style={{
                    width: '56px',
                    height: '32px',
                    borderRadius: '16px',
                    backgroundColor: showAreaSelectorInRecording ? 'rgba(81, 70, 230, 0.2)' : '#e5e7eb',
                    border: 'none'
                  }}
                  aria-label={`Toggle area selector visibility: ${showAreaSelectorInRecording ? 'On' : 'Off'}`}
                >
                  <span
                    className="absolute rounded-full transition-all duration-300 ease-in-out"
                    style={{
                      width: '24px',
                      height: '24px',
                      backgroundColor: showAreaSelectorInRecording ? '#5146E6' : '#9ca3af',
                      transform: showAreaSelectorInRecording ? 'translateX(12px)' : 'translateX(-12px)'
                    }}
                  />
                  <span className="sr-only">{showAreaSelectorInRecording ? 'On' : 'Off'}</span>
                </button>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-700">
              <p className="text-xs text-gray-500 mb-4">
                These settings only affect demo recordings. By default, all UI elements are hidden from recordings for privacy.
              </p>
              <button
                onClick={() => setShowSettings(false)}
                className="w-full px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
              >
                Close Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Source Selector */}
      <SourceSelector
        isVisible={showSourceSelector}
        onSourceSelected={handleSourceSelected}
        onCancel={handleSourceSelectionCancelled}
      />

      {/* Note: Webcam preview is now handled by floating window during recording */}
      {/* WebcamOverlay removed - webcam is shown in floating window */}
    </div>
  );
};

export default App;