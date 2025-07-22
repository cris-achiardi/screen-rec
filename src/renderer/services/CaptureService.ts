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
            frameRate: { ideal: 30 }
          }
        };
      case '2k':
        return {
          video: {
            width: { ideal: 2560 },
            height: { ideal: 1440 },
            frameRate: { ideal: 30 }
          }
        };
      case '1080p':
      default:
        return {
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 }
          }
        };
    }
  }
  
  async startScreenCapture(quality: VideoQuality = '1080p'): Promise<MediaStream> {
    try {
      const constraints = this.getConstraintsForQuality(quality);
      
      // Request screen capture using modern API
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          ...constraints.video,
          cursor: 'always' // Include cursor in recording
        },
        audio: true // Include system audio if available
      });
      
      // Add event listener for when user stops sharing
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        console.log('Screen sharing stopped by user');
        this.stopScreenCapture(stream);
      });
      
      return stream;
    } catch (error) {
      console.error('Error starting screen capture:', error);
      throw new Error(`Failed to start screen capture: ${error.message}`);
    }
  }
  
  async startWebcamCapture(): Promise<MediaStream> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 }
        },
        audio: true
      });
      
      return stream;
    } catch (error) {
      console.error('Error starting webcam capture:', error);
      throw new Error(`Failed to start webcam capture: ${error.message}`);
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
  
  stopAllCaptures(screenStream?: MediaStream, webcamStream?: MediaStream): void {
    if (screenStream) {
      this.stopScreenCapture(screenStream);
    }
    if (webcamStream) {
      this.stopWebcamCapture(webcamStream);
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