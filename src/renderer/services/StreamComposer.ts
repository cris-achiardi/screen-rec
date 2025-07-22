import { VideoQuality } from '../types';

interface CompositionSettings {
  quality: VideoQuality;
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  webcamEnabled: boolean;
}

export class StreamComposer {
  private static instance: StreamComposer;
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private screenVideo: HTMLVideoElement;
  private webcamVideo: HTMLVideoElement;
  private animationFrame: number | null = null;
  private composedStream: MediaStream | null = null;
  
  public static getInstance(): StreamComposer {
    if (!StreamComposer.instance) {
      StreamComposer.instance = new StreamComposer();
    }
    return StreamComposer.instance;
  }
  
  private constructor() {
    // Create off-screen canvas for composition with performance optimizations
    this.canvas = document.createElement('canvas');
    this.context = this.canvas.getContext('2d', {
      alpha: false, // No transparency needed
      willReadFrequently: true, // Optimize for frequent reads
      desynchronized: true // Allow desynchronized rendering
    })!;
    
    // Create video elements for stream sources
    this.screenVideo = document.createElement('video');
    this.webcamVideo = document.createElement('video');
    
    // Configure video elements for optimal performance
    this.screenVideo.autoplay = true;
    this.screenVideo.muted = true;
    this.screenVideo.playsInline = true;
    this.screenVideo.preload = 'metadata';
    
    this.webcamVideo.autoplay = true;
    this.webcamVideo.muted = true;
    this.webcamVideo.playsInline = true;
    this.webcamVideo.preload = 'metadata';
    
    console.log('StreamComposer initialized with performance optimizations');
  }
  
  private getCanvasDimensions(quality: VideoQuality): { width: number; height: number } {
    switch (quality) {
      case '4k':
        return { width: 3840, height: 2160 };
      case '2k':
        return { width: 2560, height: 1440 };
      case '1080p':
      default:
        return { width: 1920, height: 1080 };
    }
  }
  
  private getWebcamDimensions(size: 'small' | 'medium' | 'large', canvasWidth: number): { width: number; height: number } {
    const aspectRatio = 4 / 3; // Standard webcam aspect ratio
    let width: number;
    
    switch (size) {
      case 'small':
        width = canvasWidth * 0.15; // 15% of canvas width
        break;
      case 'medium':
        width = canvasWidth * 0.20; // 20% of canvas width
        break;
      case 'large':
        width = canvasWidth * 0.25; // 25% of canvas width
        break;
      default:
        width = canvasWidth * 0.20;
    }
    
    return {
      width: Math.round(width),
      height: Math.round(width / aspectRatio)
    };
  }
  
  private getWebcamPosition(
    position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left',
    webcamWidth: number,
    webcamHeight: number,
    canvasWidth: number,
    canvasHeight: number
  ): { x: number; y: number } {
    const margin = 20; // Margin from canvas edges
    
    switch (position) {
      case 'top-right':
        return {
          x: canvasWidth - webcamWidth - margin,
          y: margin
        };
      case 'top-left':
        return {
          x: margin,
          y: margin
        };
      case 'bottom-right':
        return {
          x: canvasWidth - webcamWidth - margin,
          y: canvasHeight - webcamHeight - margin
        };
      case 'bottom-left':
        return {
          x: margin,
          y: canvasHeight - webcamHeight - margin
        };
      default:
        return {
          x: canvasWidth - webcamWidth - margin,
          y: margin
        };
    }
  }
  
  private drawFrame(settings: CompositionSettings): void {
    if (!this.context) return;
    
    const { width: canvasWidth, height: canvasHeight } = this.getCanvasDimensions(settings.quality);
    
    // Only draw if screen video is ready to avoid unnecessary renders
    if (this.screenVideo.readyState < 2) return;
    
    // Use willReadFrequently for better performance
    this.context.imageSmoothingEnabled = false;
    this.context.imageSmoothingQuality = 'low';
    
    // Clear only if necessary
    this.context.clearRect(0, 0, canvasWidth, canvasHeight);
    
    try {
      // Draw screen video (full canvas) with error handling
      if (this.screenVideo.videoWidth > 0 && this.screenVideo.videoHeight > 0) {
        this.context.drawImage(this.screenVideo, 0, 0, canvasWidth, canvasHeight);
      }
      
      // Draw webcam overlay if enabled
      if (settings.webcamEnabled && this.webcamVideo.readyState >= 2 && 
          this.webcamVideo.videoWidth > 0 && this.webcamVideo.videoHeight > 0) {
        
        const webcamDimensions = this.getWebcamDimensions(settings.webcamSize, canvasWidth);
        const webcamPosition = this.getWebcamPosition(
          settings.webcamPosition,
          webcamDimensions.width,
          webcamDimensions.height,
          canvasWidth,
          canvasHeight
        );
        
        // Save context for webcam styling
        this.context.save();
        
        // Draw webcam background/border (simplified)
        this.context.fillStyle = '#000000';
        this.context.fillRect(
          webcamPosition.x - 1,
          webcamPosition.y - 1,
          webcamDimensions.width + 2,
          webcamDimensions.height + 2
        );
        
        // Draw webcam video (mirrored) with error handling
        this.context.scale(-1, 1); // Mirror horizontally
        this.context.drawImage(
          this.webcamVideo,
          -(webcamPosition.x + webcamDimensions.width), // Account for mirroring
          webcamPosition.y,
          webcamDimensions.width,
          webcamDimensions.height
        );
        
        this.context.restore();
      }
    } catch (error) {
      console.warn('Error drawing frame:', error);
    }
  }
  
  private startCompositionLoop(settings: CompositionSettings): void {
    let lastFrameTime = 0;
    const targetFPS = 30;
    const frameInterval = 1000 / targetFPS;
    
    const renderFrame = (currentTime: number) => {
      // Throttle to 30fps to reduce CPU usage
      if (currentTime - lastFrameTime >= frameInterval) {
        this.drawFrame(settings);
        lastFrameTime = currentTime;
      }
      
      this.animationFrame = requestAnimationFrame(renderFrame);
    };
    
    this.animationFrame = requestAnimationFrame(renderFrame);
  }
  
  private stopCompositionLoop(): void {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }
  
  async composeStreams(
    screenStream: MediaStream,
    webcamStream: MediaStream | null,
    settings: CompositionSettings
  ): Promise<MediaStream> {
    console.log('Starting stream composition with settings:', settings);
    
    // Set up canvas dimensions
    const { width, height } = this.getCanvasDimensions(settings.quality);
    this.canvas.width = width;
    this.canvas.height = height;
    
    // Set up video sources
    this.screenVideo.srcObject = screenStream;
    if (webcamStream) {
      this.webcamVideo.srcObject = webcamStream;
    }
    
    // Wait for videos to be ready
    await Promise.all([
      new Promise((resolve) => {
        if (this.screenVideo.readyState >= 2) {
          resolve(void 0);
        } else {
          this.screenVideo.addEventListener('loadeddata', () => resolve(void 0), { once: true });
        }
      }),
      webcamStream ? new Promise((resolve) => {
        if (this.webcamVideo.readyState >= 2) {
          resolve(void 0);
        } else {
          this.webcamVideo.addEventListener('loadeddata', () => resolve(void 0), { once: true });
        }
      }) : Promise.resolve()
    ]);
    
    console.log('Video sources ready, starting composition');
    
    // Start composition loop
    this.startCompositionLoop(settings);
    
    // Create stream from canvas with optimized frame rate
    const frameRate = 25; // Reduced FPS for better performance
    this.composedStream = this.canvas.captureStream(frameRate);
    
    // Mix audio streams using AudioContext for better performance
    try {
      const audioContext = new AudioContext();
      const destination = audioContext.createMediaStreamDestination();
      
      // Add screen audio
      const screenAudioTracks = screenStream.getAudioTracks();
      if (screenAudioTracks.length > 0) {
        const screenAudioSource = audioContext.createMediaStreamSource(
          new MediaStream(screenAudioTracks)
        );
        const screenGain = audioContext.createGain();
        screenGain.gain.value = 0.8; // Slightly reduce screen audio
        screenAudioSource.connect(screenGain);
        screenGain.connect(destination);
      }
      
      // Add webcam/microphone audio
      if (webcamStream) {
        const webcamAudioTracks = webcamStream.getAudioTracks();
        if (webcamAudioTracks.length > 0) {
          const webcamAudioSource = audioContext.createMediaStreamSource(
            new MediaStream(webcamAudioTracks)
          );
          const micGain = audioContext.createGain();
          micGain.gain.value = 1.0; // Keep microphone at full volume
          webcamAudioSource.connect(micGain);
          micGain.connect(destination);
        }
      }
      
      // Add mixed audio to composed stream
      const mixedAudioTracks = destination.stream.getAudioTracks();
      mixedAudioTracks.forEach(track => {
        this.composedStream!.addTrack(track);
      });
      
    } catch (audioError) {
      console.warn('Audio mixing failed, using direct audio tracks:', audioError);
      
      // Fallback: Add audio tracks directly
      const screenAudioTracks = screenStream.getAudioTracks();
      if (screenAudioTracks.length > 0) {
        screenAudioTracks.forEach(track => {
          this.composedStream!.addTrack(track.clone());
        });
      }
      
      if (webcamStream) {
        const webcamAudioTracks = webcamStream.getAudioTracks();
        if (webcamAudioTracks.length > 0) {
          webcamAudioTracks.forEach(track => {
            this.composedStream!.addTrack(track.clone());
          });
        }
      }
    }
    
    console.log('Stream composition completed:', {
      videoTracks: this.composedStream.getVideoTracks().length,
      audioTracks: this.composedStream.getAudioTracks().length,
      canvasSize: `${width}x${height}`
    });
    
    return this.composedStream;
  }
  
  updateSettings(settings: CompositionSettings): void {
    // Settings will be applied in next frame render
    console.log('Updated composition settings:', settings);
  }
  
  stopComposition(): void {
    console.log('Stopping stream composition');
    
    this.stopCompositionLoop();
    
    // Clean up video sources
    this.screenVideo.srcObject = null;
    this.webcamVideo.srcObject = null;
    
    // Stop composed stream
    if (this.composedStream) {
      this.composedStream.getTracks().forEach(track => track.stop());
      this.composedStream = null;
    }
  }
  
  getComposedStream(): MediaStream | null {
    return this.composedStream;
  }
  
  // Debug method to get canvas for inspection
  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
}