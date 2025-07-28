import { VideoQuality } from '../types';

export interface CaptureConstraints {
  video: {
    width: { ideal: number };
    height: { ideal: number };
    frameRate: { ideal: number };
  };
}

export class CaptureService {
  private static instance: CaptureService;
  
  public static getInstance(): CaptureService {
    if (!CaptureService.instance) {
      CaptureService.instance = new CaptureService();
    }
    return CaptureService.instance;
  }
  
  private getConstraintsForQuality(quality: VideoQuality): CaptureConstraints {
    switch (quality) {
      case '4k':
        return {
          video: {
            width: { ideal: 3840 },
            height: { ideal: 2160 },
            frameRate: { ideal: 24 } // Reduced for 4K to improve performance
          }
        };
      case '2k':
        return {
          video: {
            width: { ideal: 2560 },
            height: { ideal: 1440 },
            frameRate: { ideal: 30 } // Keep 30fps for 2K
          }
        };
      case '1080p':
      default:
        return {
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 } // Standard 30fps for 1080p
          }
        };
    }
  }
  
  async startScreenCapture(quality: VideoQuality = '1080p', sourceId?: string): Promise<MediaStream> {
    try {
      // Try Electron's native desktopCapturer first
      if (window.electronAPI) {
        return await this.startElectronScreenCapture(quality, sourceId);
      }
      
      // Fallback to browser API
      return await this.startBrowserScreenCapture(quality);
      
    } catch (error) {
      console.error('Error starting screen capture:', error);
      
      // Provide more specific error messages
      if (error.name === 'NotAllowedError') {
        throw new Error('Screen capture permission denied. Please allow screen recording and try again.');
      } else if (error.name === 'NotSupportedError') {
        throw new Error('Screen capture is not supported on this system. Try using Chrome or Firefox.');
      } else if (error.name === 'NotFoundError') {
        throw new Error('No screen available for capture.');
      } else if (error.name === 'AbortError') {
        throw new Error('Screen capture was cancelled by user.');
      } else {
        throw new Error(`Screen capture failed: ${error.message || 'Unknown error'}`);
      }
    }
  }
  
  private async startElectronScreenCapture(quality: VideoQuality, sourceId?: string): Promise<MediaStream> {
    console.log('Using Electron native screen capture');
    
    let selectedSource;
    
    if (sourceId) {
      // Check if this is a custom area source
      if (sourceId.startsWith('custom-area:')) {
        console.log('🎯 Custom area recording detected, using screen source instead');
        // For custom area, we need to use the actual screen source, not the custom ID
        // The area cropping will be handled by ComposedRecordingService
        const sources = await window.electronAPI.getDesktopSources();
        const screenSource = sources.find(source => 
          source.id.startsWith('screen:') || 
          source.name.includes('Entire Screen') ||
          source.name.includes('Screen 1')
        );
        
        if (!screenSource) {
          throw new Error('No screen source available for custom area recording');
        }
        
        selectedSource = screenSource;
        console.log('📺 Using screen source for custom area:', screenSource.name, 'ID:', screenSource.id);
      } else {
        // Use the provided source ID directly
        console.log('Using provided source ID:', sourceId);
        selectedSource = { id: sourceId, name: 'Selected Source' };
      }
    } else {
      // Auto-select source (fallback for backwards compatibility)
      const sources = await window.electronAPI.getDesktopSources();
      console.log('Available sources:', sources.length);
      console.log('Source names:', sources.map(s => `"${s.name}" (id: ${s.id})`));
      
      // MOST IMPORTANT: Prioritize sources with 'screen:' prefix first (these are always full displays)
      let screenSource = sources.find(source => source.id.startsWith('screen:'));
      
      // If no 'screen:' ID found, try name-based matching
      if (!screenSource) {
        screenSource = sources.find(source => 
          source.name.includes('Entire Screen') || 
          source.name.includes('Screen 1') ||
          source.name.includes('Display 1') ||
          source.name.includes('Pantalla completa') || // Spanish "Full Screen"
          source.name.includes('Full Screen')
        );
      }
      
      // If still no screen source found, look for any display-related source
      if (!screenSource) {
        screenSource = sources.find(source => 
          source.name.toLowerCase().includes('desktop') ||
          source.name.toLowerCase().includes('monitor') ||
          (source.name.toLowerCase().includes('screen') && !source.name.includes('ScreenRec'))
        );
      }
      
      // Last resort: use the first source that's not our own app
      if (!screenSource) {
        screenSource = sources.find(source => !source.name.includes('ScreenRec'));
      }
      
      if (!screenSource) {
        throw new Error('No screen source available for capture. Available sources: ' + sources.map(s => s.name).join(', '));
      }
      
      selectedSource = screenSource;
    }
    
    console.log('Selected source:', selectedSource.name, 'with ID:', selectedSource.id);
    
    const constraints = this.getConstraintsForQuality(quality);
    
    // Use getUserMedia with the screen source
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'desktop',
          maxFrameRate: 60,
          sampleSize: 16,
          sampleRate: 48000 // Higher sample rate for better audio quality
        }
      } as any,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: selectedSource.id,
          ...constraints.video
        }
      } as any
    });
    
    console.log('Electron screen capture started successfully:', {
      videoTracks: stream.getVideoTracks().length,
      audioTracks: stream.getAudioTracks().length
    });
    
    return stream;
  }
  
  private async startBrowserScreenCapture(quality: VideoQuality): Promise<MediaStream> {
    console.log('Using browser getDisplayMedia API');
    
    // Check if getDisplayMedia is supported
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      throw new Error('Screen capture is not supported in this browser. Please use Chrome, Firefox, or Safari.');
    }
    
    const constraints = this.getConstraintsForQuality(quality);
    
    console.log('Requesting screen capture with constraints:', constraints);
    
    // Request screen capture using modern API
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        ...constraints.video,
        // @ts-ignore - cursor is valid for getDisplayMedia but not in types
        cursor: 'always' // Include cursor in recording
      },
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        sampleRate: 44100
      }
    });
    
    console.log('Browser screen capture started successfully:', {
      videoTracks: stream.getVideoTracks().length,
      audioTracks: stream.getAudioTracks().length
    });
    
    // Add event listener for when user stops sharing
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      console.log('Screen sharing stopped by user');
      this.stopScreenCapture(stream);
    });
    
    return stream;
  }
  
  async startWebcamCapture(): Promise<MediaStream> {
    try {
      console.log('🎥 Starting webcam capture...');
      
      // Check if navigator.mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Media devices API not available. This may be due to development environment configuration.');
      }

      // First try to enumerate devices to check availability
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        const audioDevices = devices.filter(device => device.kind === 'audioinput');
        
        console.log('📹 Available devices:', {
          video: videoDevices.length,
          audio: audioDevices.length,
          videoLabels: videoDevices.map(d => d.label || 'Unknown'),
          audioLabels: audioDevices.map(d => d.label || 'Unknown')
        });
        
        if (videoDevices.length === 0) {
          throw new Error('No camera devices found');
        }
      } catch (enumError) {
        console.warn('⚠️ Could not enumerate devices:', enumError);
        // Continue anyway, getUserMedia might still work
      }

      // Optimize webcam settings for better performance during composition
      const constraints = {
        video: {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          frameRate: { ideal: 15, max: 30 } // Reduced frame rate for better performance
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100
        }
      };
      
      console.log('📺 Requesting media with constraints:', constraints);
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      console.log('✅ Webcam capture started successfully:', {
        videoTracks: stream.getVideoTracks().length,
        audioTracks: stream.getAudioTracks().length,
        videoTrackDetails: stream.getVideoTracks().map(track => ({
          label: track.label,
          enabled: track.enabled,
          readyState: track.readyState,
          settings: track.getSettings?.()
        })),
        audioTrackDetails: stream.getAudioTracks().map(track => ({
          label: track.label,
          enabled: track.enabled,
          readyState: track.readyState
        }))
      });
      
      return stream;
    } catch (error: any) {
      console.error('❌ Error starting webcam capture:', error);
      
      // Provide more specific error messages based on the error type
      let errorMessage = 'Failed to start webcam capture';
      
      if (error.name === 'NotAllowedError') {
        errorMessage = 'Camera/microphone access denied. Please check permissions in System Preferences.';
      } else if (error.name === 'NotFoundError') {
        errorMessage = 'No camera or microphone found. Please connect a device and try again.';
      } else if (error.name === 'NotSupportedError') {
        errorMessage = 'Camera/microphone not supported by your browser or system.';
      } else if (error.name === 'NotReadableError') {
        errorMessage = 'Camera/microphone is already in use by another application.';
      } else if (error.name === 'AbortError') {
        errorMessage = 'Camera/microphone access was aborted.';
      } else if (error.name === 'TypeError') {
        errorMessage = 'Media devices API error. This may be due to development environment settings.';
      } else {
        errorMessage = `Camera access failed: ${error.message || 'Unknown error'}`;
      }
      
      throw new Error(errorMessage);
    }
  }
  
  async startMicrophoneCapture(): Promise<MediaStream> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100
        }
      });
      
      console.log('Microphone capture started:', {
        audioTracks: stream.getAudioTracks().length
      });
      
      return stream;
    } catch (error) {
      console.error('Error starting microphone capture:', error);
      throw new Error(`Failed to start microphone capture: ${error.message}`);
    }
  }
  
  stopScreenCapture(stream: MediaStream): void {
    if (stream) {
      stream.getTracks().forEach(track => {
        track.stop();
        console.log(`Stopped ${track.kind} track`);
      });
    }
  }
  
  stopWebcamCapture(stream: MediaStream): void {
    if (stream) {
      stream.getTracks().forEach(track => {
        track.stop();
        console.log(`Stopped webcam ${track.kind} track`);
      });
    }
  }
  
  stopAllCaptures(screenStream?: MediaStream, webcamStream?: MediaStream, microphoneStream?: MediaStream): void {
    if (screenStream) {
      this.stopScreenCapture(screenStream);
    }
    if (webcamStream) {
      this.stopWebcamCapture(webcamStream);
    }
    if (microphoneStream) {
      console.log('Stopping microphone capture');
      microphoneStream.getTracks().forEach(track => {
        track.stop();
        console.log(`Stopped microphone ${track.kind} track`);
      });
    }
  }
  
  async getAvailableDevices(): Promise<MediaDeviceInfo[]> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(device => device.kind === 'videoinput');
    } catch (error) {
      console.error('Error enumerating devices:', error);
      return [];
    }
  }
  
  async getAvailableSources(): Promise<{id: string; name: string; thumbnail: string; display_id?: string}[]> {
    try {
      if (window.electronAPI) {
        return await window.electronAPI.getDesktopSources();
      }
      return [];
    } catch (error) {
      console.error('Error getting available sources:', error);
      return [];
    }
  }
  
  async checkPermissions(): Promise<{screen: boolean; webcam: boolean}> {
    const permissions = {
      screen: false,
      webcam: false
    };
    
    try {
      // Check screen capture (no direct permission API, try to access)
      const testStream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: 1, height: 1 }
      });
      testStream.getTracks().forEach(track => track.stop());
      permissions.screen = true;
    } catch {
      permissions.screen = false;
    }
    
    try {
      // Check webcam permission
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
      permissions.webcam = result.state === 'granted';
    } catch {
      // Fallback: try to access webcam
      try {
        const testStream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1, height: 1 }
        });
        testStream.getTracks().forEach(track => track.stop());
        permissions.webcam = true;
      } catch {
        permissions.webcam = false;
      }
    }
    
    return permissions;
  }
}