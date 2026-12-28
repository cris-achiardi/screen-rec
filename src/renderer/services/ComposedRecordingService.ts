import { VideoQuality } from '../types';
import { WebcamStyleService, DEFAULT_WEBCAM_STYLE, WebcamStyle } from './WebcamStyleService';
import { WindowManagerBridge } from './WindowManagerBridge';
import { AudioLevelMonitor } from './AudioLevelMonitor';
import { RecordingStatus, WebcamPosition } from '../../types/RecordingUI';
import { logCoordinateDebug, getCanvasRecordingDimensions, type Area } from '../utils/coordinateUtils';
import { ProcessingQueue } from './ProcessingQueue';
import { TempFileManager, RecordingMetadata } from './TempFileManager';

interface ComposedRecordingConfig {
  quality: VideoQuality;
  webcamPosition: WebcamPosition;
  webcamSize: 'small' | 'medium' | 'large';
  webcamStyle?: WebcamStyle; // Optional webcam styling
  recordingArea?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

// Pre-computed area coordinates for performance (calculated once at recording start)
interface PrecomputedArea {
  videoX: number;
  videoY: number;
  videoWidth: number;
  videoHeight: number;
}

export class ComposedRecordingService {
  private static instance: ComposedRecordingService;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private animationFrame: number | null = null;
  private isRecording: boolean = false;
  private isPaused: boolean = false;
  
  // Video elements for composition
  private screenVideo: HTMLVideoElement | null = null;
  // Note: webcam is now handled by floating window, no longer composited

  // Audio mixing components
  private audioContext: AudioContext | null = null;
  private audioDestination: MediaStreamAudioDestinationNode | null = null;
  private systemGain: GainNode | null = null;
  private micGain: GainNode | null = null;
  
  // Audio mute state tracking
  private isMicMuted: boolean = false;
  private isSystemMuted: boolean = false;

  // Webcam styling service
  private webcamStyleService = new WebcamStyleService();
  private currentWebcamStyle: WebcamStyle = DEFAULT_WEBCAM_STYLE;

  // UI services
  private windowManagerBridge: WindowManagerBridge | null = null;
  private audioMonitor: AudioLevelMonitor | null = null;
  
  // Recording state
  private recordingStartTime: number = 0;
  private recordingTimer: NodeJS.Timeout | null = null;
  private currentConfig: ComposedRecordingConfig | null = null;
  
  // ⚡ PHASE 3: Recording metadata for post-processing
  private recordingMetadata: RecordingMetadata | null = null;
  
  // ⚡ PHASE 3: Pending crop data for file replacement
  private pendingCropBlob: Blob | null = null;
  private pendingCropMetadata: RecordingMetadata | null = null;
  private latestCroppedBlob: Blob | null = null;
  private savedFilePath: string | null = null;
  
  // ⚡ PHASE 3: Post-processing services
  private processingQueue: ProcessingQueue | null = null;
  private tempFileManager: TempFileManager | null = null;
  
  // Dynamic webcam controls
  private currentWebcamPosition: WebcamPosition = 'top-right';
  private currentWebcamSize: 'small' | 'medium' | 'large' = 'medium';

  private constructor() {
    this.initializeUIServices();
  }

  public static getInstance(): ComposedRecordingService {
    if (!ComposedRecordingService.instance) {
      ComposedRecordingService.instance = new ComposedRecordingService();
    }
    return ComposedRecordingService.instance;
  }

  private initializeUIServices(): void {
    console.log('🎛️ Initializing UI services for recording');
    
    // Initialize WindowManagerBridge
    this.windowManagerBridge = WindowManagerBridge.getInstance();
    this.setupWindowManagerListeners();

    // Initialize AudioLevelMonitor
    this.audioMonitor = new AudioLevelMonitor();
    
    // ⚡ PHASE 3: Initialize post-processing services
    console.log('🔧 Initializing post-processing services...');
    this.processingQueue = ProcessingQueue.getInstance();
    this.tempFileManager = TempFileManager.getInstance();
    this.setupPostProcessingListeners();
    
    console.log('✅ Post-processing services initialized:', {
      processingQueue: !!this.processingQueue,
      tempFileManager: !!this.tempFileManager
    });
  }

  private setupWindowManagerListeners(): void {
    if (!this.windowManagerBridge) return;

    this.windowManagerBridge.on('recording-stop', () => {
      console.log('🛑 Stop recording requested from overlay');
      this.stopComposedRecording().catch(console.error);
    });

    this.windowManagerBridge.on('recording-pause', () => {
      console.log('⏸️ Pause recording requested from overlay');
      this.togglePause();
    });

    this.windowManagerBridge.on('audio-toggle', (audioType: 'mic' | 'system') => {
      console.log(`🔊 Toggle ${audioType} audio requested from overlay`);
      this.toggleAudioMute(audioType);
    });

    this.windowManagerBridge.on('webcam-position-change', (position: WebcamPosition) => {
      console.log(`📹 Webcam position change requested: ${position}`);
      this.updateWebcamPosition(position);
    });

    this.windowManagerBridge.on('webcam-size-change', (size: 'small' | 'medium' | 'large') => {
      console.log(`📹 Webcam size change requested: ${size}`);
      this.updateWebcamSize(size);
    });

    this.windowManagerBridge.on('webcam-shape-change', (shape: 'rounded-square' | 'circle') => {
      console.log(`🎨 Webcam shape change requested: ${shape}`);
      // Update the current webcam style with the new shape
      this.currentWebcamStyle = { ...this.currentWebcamStyle, shape };
    });
  }

  /**
   * ⚡ PHASE 3: Setup listeners for post-processing events
   */
  private setupPostProcessingListeners(): void {
    if (!this.processingQueue || !this.tempFileManager) return;

    // Processing queue events
    this.processingQueue.on('job-started', (jobId: string, job: any) => {
      console.log(`🎬 Background processing started: ${job.fileName}`);
      // TODO: Show processing notification
    });

    this.processingQueue.on('progress', (jobId: string, progress: number, job: any) => {
      console.log(`📊 Processing progress for ${job.fileName}: ${progress}%`);
      // TODO: Update progress indicator
    });

    this.processingQueue.on('job-completed', async (jobId: string, outputBlob: Blob, job: any) => {
      console.log(`✅ Background processing completed: ${job.fileName}`);
      console.log(`📁 Cropped file size: ${(outputBlob.size / 1024 / 1024).toFixed(1)}MB`);
      console.log('🔍 File replacement debug:', {
        hasSavedFilePath: !!this.savedFilePath,
        savedFilePath: this.savedFilePath,
        hasElectronAPI: !!window.electronAPI,
        outputBlobSize: `${(outputBlob.size / 1024 / 1024).toFixed(1)}MB`
      });
      
      // Save the cropped version to the 'cropped' directory (separate from backup)
      if (this.savedFilePath && window.electronAPI) {
        try {
          console.log('✂️ Saving cropped version to cropped directory...');
          const buffer = await outputBlob.arrayBuffer();
          
          // Generate filename for cropped version (same base name as backup)
          const backupFileName = this.savedFilePath ? this.savedFilePath.split(/[\\/]/).pop() || 'cropped_video.mp4' : 'cropped_video.mp4';
          
          // Save to 'cropped' directory
          const croppedFilePath = await window.electronAPI.saveFile(buffer, backupFileName, 'cropped');
          console.log('🎉 Cropped version saved successfully!');
          console.log(`✅ Cropped file: ${croppedFilePath} (${(outputBlob.size / 1024 / 1024).toFixed(1)}MB)`);
          console.log(`📁 Backup file remains at: ${this.savedFilePath}`);
          
          // Clean up pending data
          this.pendingCropBlob = null;
          this.pendingCropMetadata = null;
          this.savedFilePath = null;
          
        } catch (error) {
          console.error('❌ Failed to replace file with cropped version:', error);
          console.log('💾 The original full-screen file is still available');
        }
      } else {
        console.log('⚠️ No saved file path available for replacement');
      }
      
      // Clean up metadata after background processing completes
      this.recordingMetadata = null;
      this.pendingCropBlob = null;
      this.pendingCropMetadata = null;
      this.savedFilePath = null;
      console.log('🧹 Background processing metadata cleaned up');
    });

    this.processingQueue.on('job-failed', (jobId: string, error: Error, job: any) => {
      console.error(`❌ Background processing failed for ${job.fileName}:`, error.message);
      // TODO: Show error notification and offer uncropped version
    });

    // Temp file manager events
    this.tempFileManager.on('temp-created', (tempId: string, tempFile: any) => {
      console.log(`📁 Temp file created: ${tempFile.fileName}`);
    });

    this.tempFileManager.on('file-replaced', (tempId: string, finalPath: string, tempFile: any) => {
      console.log(`🔄 File replacement completed: ${finalPath}`);
      // TODO: Show desktop notification
    });

    this.tempFileManager.on('replacement-failed', (tempId: string, error: Error, tempFile: any) => {
      console.error(`❌ File replacement failed for ${tempFile.fileName}:`, error.message);
      // TODO: Offer uncropped version
    });
  }

  private getCanvasDimensions(quality: VideoQuality): { width: number; height: number } {
    // ⚡ PHASE 3: Always use full screen dimensions for optimal performance
    // Custom area cropping now happens in post-processing, eliminating real-time bottleneck
    
    // 1️⃣ Define maximum resolutions per quality preset
    const maxDimensions = {
      '4k': { x: 0, y: 0, width: 3840, height: 2160 },
      '2k': { x: 0, y: 0, width: 2560, height: 1440 },
      '1080p': { x: 0, y: 0, width: 1920, height: 1080 }
    }[quality];

    // 2️⃣ Always use full screen dimensions (eliminates area-specific canvas complexity)
    const sourceArea: Area = {
      x: 0,
      y: 0,
      width: window.screen.width,
      height: window.screen.height
    };
    
    const recordingType = this.currentConfig?.recordingArea ? 'custom area (post-process)' : 'full screen';
    logCoordinateDebug(`Full screen recording for ${recordingType} (CSS pixels)`, sourceArea);

    // 3️⃣ Use utility function to get proper canvas dimensions with devicePixelRatio handling
    const canvasDimensions = getCanvasRecordingDimensions(sourceArea, maxDimensions);
    
    console.log(`🎯 Canvas dimensions for ${quality} ${recordingType}: ${canvasDimensions.width}×${canvasDimensions.height}`);
    console.log(`📐 Full screen aspect ratio: ${(canvasDimensions.width/canvasDimensions.height).toFixed(2)}:1`);

    return {
      width: canvasDimensions.width,
      height: canvasDimensions.height
    };
  }

  private getWebcamDimensions(size: 'small' | 'medium' | 'large', canvasWidth: number, webcamVideo?: HTMLVideoElement | null): { width: number; height: number } {
    const sizeFactors = {
      small: 0.16,   // 16% of screen width
      medium: 0.20,  // 20% of screen width  
      large: 0.24    // 24% of screen width
    };

    // 1️⃣ Get native webcam aspect ratio from actual video dimensions
    let aspectRatio = 16 / 9; // Fallback to 16:9 if video not available
    
    if (webcamVideo && webcamVideo.videoWidth > 0 && webcamVideo.videoHeight > 0) {
      aspectRatio = webcamVideo.videoWidth / webcamVideo.videoHeight;
      console.log(`📹 Native webcam dimensions: ${webcamVideo.videoWidth}×${webcamVideo.videoHeight} (aspect ratio: ${aspectRatio.toFixed(2)}:1)`);
    } else {
      console.log(`📹 Using fallback webcam aspect ratio: ${aspectRatio.toFixed(2)}:1 (video not ready)`);
    }

    // 2️⃣ Calculate webcam overlay size respecting native aspect ratio
    const webcamWidth = canvasWidth * sizeFactors[size];
    const webcamHeight = webcamWidth / aspectRatio;

    console.log(`🔍 Webcam overlay size (${size}): ${Math.round(webcamWidth)}×${Math.round(webcamHeight)}`);

    return {
      width: Math.round(webcamWidth),
      height: Math.round(webcamHeight)
    };
  }

  private getWebcamPosition(
    position: ComposedRecordingConfig['webcamPosition'],
    webcamWidth: number,
    webcamHeight: number,
    canvasWidth: number,
    canvasHeight: number
  ): { x: number; y: number } {
    const margin = 20; // 20px margin from edges
    
    // Calculate the square mask size (smaller dimension) for proper positioning
    const maskSize = Math.min(webcamWidth, webcamHeight);
    
    // Calculate offset to center the square mask within the original webcam bounds
    const maskOffsetX = (webcamWidth - maskSize) / 2;
    const maskOffsetY = (webcamHeight - maskSize) / 2;

    switch (position) {
      case 'top-right':
        return { 
          x: canvasWidth - maskSize - margin - maskOffsetX, 
          y: margin - maskOffsetY 
        };
      case 'top-left':
        return { 
          x: margin - maskOffsetX, 
          y: margin - maskOffsetY 
        };
      case 'bottom-right':
        return { 
          x: canvasWidth - maskSize - margin - maskOffsetX, 
          y: canvasHeight - maskSize - margin - maskOffsetY 
        };
      case 'bottom-left':
        return { 
          x: margin - maskOffsetX, 
          y: canvasHeight - maskSize - margin - maskOffsetY 
        };
    }
  }

  private getBestMimeType(preferredFormat?: 'webm' | 'mp4'): string {
    // Define codec preferences based on format
    const webmTypes = [
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
    
    const mp4Types = [
      'video/mp4;codecs=h264,aac',
      'video/mp4'
    ];
    
    // Choose types based on preferred format
    let types: string[];
    if (preferredFormat === 'mp4') {
      types = [...mp4Types, ...webmTypes]; // Prefer MP4, fallback to WebM
    } else {
      types = [...webmTypes, ...mp4Types]; // Prefer WebM, fallback to MP4
    }
    
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        console.log('Using MIME type for composed recording:', type);
        return type;
      }
    }
    
    return 'video/webm'; // fallback
  }

  private getRecordingOptions(config: ComposedRecordingConfig & { format?: 'webm' | 'mp4' }): MediaRecorderOptions {
    const options: MediaRecorderOptions = {
      mimeType: this.getBestMimeType(config.format)
    };
    
    // Set bitrates based on quality  
    switch (config.quality) {
      case '4k':
        options.videoBitsPerSecond = 20000000; // 20 Mbps
        break;
      case '2k':
        options.videoBitsPerSecond = 12000000; // 12 Mbps
        break;
      case '1080p':
      default:
        options.videoBitsPerSecond = 8000000; // 8 Mbps
        break;
    }
    
    options.audioBitsPerSecond = 256000; // 256 kbps for good audio quality
    return options;
  }

  /**
   * Create properly mixed audio stream using AudioContext
   * This solves the issue where browser doesn't mix multiple audio tracks correctly
   */
  private async createMixedAudioStream(
    screenStream: MediaStream,
    microphoneStream: MediaStream | null
  ): Promise<MediaStream | null> {
    const screenAudioTracks = screenStream.getAudioTracks();
    const microphoneAudioTracks = microphoneStream?.getAudioTracks() || [];

    if (screenAudioTracks.length === 0 && microphoneAudioTracks.length === 0) {
      console.log('🔇 No audio tracks to mix');
      return null;
    }

    try {
      console.log('🎛️ Creating AudioContext...');
      // Create AudioContext with high sample rate for quality
      this.audioContext = new AudioContext({ 
        sampleRate: 48000,
        latencyHint: 'interactive'
      });
      console.log('✅ AudioContext created, state:', this.audioContext.state);

      // Ensure AudioContext is not suspended (important for autoplay policies)
      if (this.audioContext.state === 'suspended') {
        console.log('🎵 AudioContext suspended, resuming...');
        
        // Add timeout for AudioContext resume to prevent hanging
        const resumeTimeout = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('AudioContext resume timeout')), 2000);
        });
        
        await Promise.race([
          this.audioContext.resume(),
          resumeTimeout
        ]);
        
        console.log('✅ AudioContext resumed, new state:', this.audioContext.state);
      }

      // Create destination for mixed audio
      this.audioDestination = this.audioContext.createMediaStreamDestination();

      console.log('🎛️ Setting up audio mixing...');

      // Mix system audio (if available)
      if (screenAudioTracks.length > 0) {
        const systemAudioStream = new MediaStream(screenAudioTracks);
        const systemSource = this.audioContext.createMediaStreamSource(systemAudioStream);
        
        // Create gain node for system audio (80% volume to leave room for microphone)
        this.systemGain = this.audioContext.createGain();
        this.systemGain.gain.value = 0.8;
        
        systemSource.connect(this.systemGain);
        this.systemGain.connect(this.audioDestination);
        
        console.log('🔊 System audio mixed at 80% volume');
      }

      // Mix microphone audio (if available)
      if (microphoneAudioTracks.length > 0) {
        const micAudioStream = new MediaStream(microphoneAudioTracks);
        const micSource = this.audioContext.createMediaStreamSource(micAudioStream);
        
        // Create gain node for microphone (100% volume - user's voice should be prominent)
        this.micGain = this.audioContext.createGain();
        this.micGain.gain.value = 1.0;
        
        micSource.connect(this.micGain);
        this.micGain.connect(this.audioDestination);
        
        console.log('🎤 Microphone audio mixed at 100% volume');
      }

      const mixedStream = this.audioDestination.stream;
      
      console.log('✅ Audio mixing completed:', {
        systemTracks: screenAudioTracks.length,
        microphoneTracks: microphoneAudioTracks.length,
        outputTracks: mixedStream.getAudioTracks().length,
        sampleRate: this.audioContext.sampleRate
      });

      return mixedStream;

    } catch (error) {
      console.error('❌ Audio mixing failed:', error);
      
      // Fallback: return original screen audio
      if (screenAudioTracks.length > 0) {
        console.log('🔄 Falling back to screen audio only');
        return new MediaStream(screenAudioTracks);
      }
      
      return null;
    }
  }

  private startCompositionLoop(config: ComposedRecordingConfig): void {
    if (!this.canvas || !this.ctx || !this.screenVideo) {
      return;
    }

    const { width: canvasWidth, height: canvasHeight } = this.getCanvasDimensions(config.quality);

    let frameCount = 0;
    const targetFPS = 30;
    const frameInterval = 1000 / targetFPS;
    let lastFrameTime = 0;

    const renderFrame = (currentTime: number) => {
      if (!this.isRecording || !this.canvas || !this.ctx || !this.screenVideo) {
        // Properly cancel animation frame to prevent infinite loop
        if (this.animationFrame) {
          cancelAnimationFrame(this.animationFrame);
          this.animationFrame = null;
        }
        console.log('🛑 Composition loop stopped - missing dependencies');
        return;
      }

      // Throttle to target FPS
      if (currentTime - lastFrameTime >= frameInterval) {
        try {
          // Clear canvas with black background
          this.ctx.fillStyle = '#000000';
          this.ctx.fillRect(0, 0, canvasWidth, canvasHeight);

          // ⚡ PHASE 3 PERFORMANCE BREAKTHROUGH: Always draw full screen (no real-time cropping!)
          // This eliminates the 100% CPU bottleneck - cropping happens in post-processing
          if (this.screenVideo.readyState >= 2 && this.screenVideo.videoWidth > 0) {
            // Always record full screen for optimal performance (30% CPU)
            this.ctx.drawImage(this.screenVideo, 0, 0, canvasWidth, canvasHeight);
            
            // Log performance improvement every 150 frames
            if (frameCount % 150 === 0) {
              try {
                const recordingType = this.currentConfig?.recordingArea ? 'Custom Area (Post-process)' : 'Full Screen';
                console.log(`🚀 Frame ${frameCount} - ${recordingType} recording at optimal performance`);
              } catch (logError) {
                // Silently ignore logging errors to prevent EPIPE crashes
              }
            }
          }

          // Note: Webcam is now handled by floating window - no need to composite here
          // The floating window will be captured by screen recording automatically

          frameCount++;
          lastFrameTime = currentTime;

          // Log performance every 10 seconds (reduced frequency)
          if (frameCount % (targetFPS * 10) === 0) {
            try {
              console.log(`📹 Recording: ${frameCount} frames (${targetFPS}fps)`);
            } catch (logError) {
              // Silently ignore logging errors to prevent EPIPE crashes
            }
          }

        } catch (error) {
          console.error('Error rendering composition frame:', error);
          // Cancel animation frame on critical errors to prevent freeze
          if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
          }
          this.isRecording = false;
          return;
        }
      }
      
      // Only continue if still recording
      if (this.isRecording) {
        this.animationFrame = requestAnimationFrame(renderFrame);
      }
    };

    this.animationFrame = requestAnimationFrame(renderFrame);
    console.log('✅ Real-time composition loop started with dynamic webcam positioning');
  }

  /**
   * ⚡ PHASE 3: Store recording metadata for post-processing
   * This replaces the old coordinate pre-computation with metadata storage
   */
  private storeRecordingMetadata(): void {
    if (!this.currentConfig?.recordingArea) {
      console.log('🎯 Full screen recording - no post-processing needed');
      this.recordingMetadata = null;
      return;
    }

    const cssArea = this.currentConfig.recordingArea;
    const { width: canvasWidth, height: canvasHeight } = this.getCanvasDimensions(this.currentConfig.quality);
    
    // Convert CSS coordinates to physical pixels for retina displays
    const devicePixelRatio = window.devicePixelRatio || 1;
    const physicalArea = {
      x: cssArea.x * devicePixelRatio,
      y: cssArea.y * devicePixelRatio, 
      width: cssArea.width * devicePixelRatio,
      height: cssArea.height * devicePixelRatio
    };
    
    console.log('📐 Retina scaling conversion:', {
      cssArea: `${cssArea.width}×${cssArea.height} at (${cssArea.x}, ${cssArea.y})`,
      physicalArea: `${physicalArea.width}×${physicalArea.height} at (${physicalArea.x}, ${physicalArea.y})`,
      devicePixelRatio
    });
    
    this.recordingMetadata = {
      recordingArea: physicalArea,
      originalDimensions: {
        width: canvasWidth,
        height: canvasHeight
      },
      quality: this.currentConfig.quality || '1080p',
      format: 'mp4', // Default format
      processingStatus: 'original',
      version: '3.0.0'
    };
    
    console.log('📝 Stored recording metadata for post-processing:', {
      area: `${physicalArea.width}×${physicalArea.height} at (${physicalArea.x}, ${physicalArea.y}) (physical pixels)`,
      quality: this.recordingMetadata.quality,
      aspectRatio: (physicalArea.width / physicalArea.height).toFixed(2)
    });
  }

  /**
   * Update webcam style in real-time during recording
   * @param style New webcam style configuration
   */
  updateWebcamStyle(style: WebcamStyle): void {
    this.currentWebcamStyle = style;
    console.log('🎨 Webcam style updated:', style.shape);
  }

  /**
   * Toggle pause/resume recording
   */
  private togglePause(): void {
    if (!this.isRecording || !this.recorder) return;

    if (this.isPaused) {
      this.recorder.resume();
      this.isPaused = false;
      console.log('▶️ Recording resumed');
    } else {
      this.recorder.pause();
      this.isPaused = true;
      console.log('⏸️ Recording paused');
    }

    // Update UI with new pause state
    this.updateRecordingStatus();
  }

  /**
   * Toggle audio mute for system or microphone
   */
  public toggleAudioMute(audioType: 'mic' | 'system'): void {
    if (audioType === 'mic' && this.micGain) {
      this.isMicMuted = !this.isMicMuted;
      this.micGain.gain.value = this.isMicMuted ? 0 : 1;
      console.log(`🎤 Microphone ${this.isMicMuted ? 'muted' : 'unmuted'}`);
    } else if (audioType === 'system' && this.systemGain) {
      this.isSystemMuted = !this.isSystemMuted;
      this.systemGain.gain.value = this.isSystemMuted ? 0 : 0.8;
      console.log(`🔊 System audio ${this.isSystemMuted ? 'muted' : 'unmuted'}`);
    }
    
    // Manually send muted state update since audio monitor doesn't know about our mute state
    this.sendMutedStateUpdate();
  }

  /**
   * Send current muted state to UI immediately (for mute button feedback)
   */
  private sendMutedStateUpdate(): void {
    if (!this.windowManagerBridge || !this.audioMonitor) return;
    
    // Get current audio levels but override with our muted state
    const currentLevels = this.audioMonitor.getCurrentLevels();
    if (currentLevels) {
      const levelsWithCorrectMuteState = {
        mic: currentLevels.mic,
        system: currentLevels.system,
        micMuted: this.isMicMuted,
        systemMuted: this.isSystemMuted
      };
      
      this.windowManagerBridge.updateAudioLevels(levelsWithCorrectMuteState);
      console.log(`📊 Updated muted state - Mic: ${this.isMicMuted}, System: ${this.isSystemMuted}`);
    }
  }

  /**
   * Update webcam position during recording
   */
  private updateWebcamPosition(position: WebcamPosition): void {
    this.currentWebcamPosition = position;
    console.log(`📹 Webcam position updated to: ${position}`);
    
    // Notify preview window
    if (this.windowManagerBridge) {
      this.windowManagerBridge.updateWebcamPosition(position);
    }
  }

  /**
   * Update webcam size during recording
   */
  private updateWebcamSize(size: 'small' | 'medium' | 'large'): void {
    this.currentWebcamSize = size;
    console.log(`📹 Webcam size updated to: ${size}`);
  }

  /**
   * Update recording status and send to UI overlays
   */
  private updateRecordingStatus(): void {
    if (!this.windowManagerBridge || !this.currentConfig) return;

    const elapsed = this.recordingStartTime > 0 ? 
      Math.floor((Date.now() - this.recordingStartTime) / 1000) : 0;

    const status: RecordingStatus = {
      isRecording: this.isRecording,
      isPaused: this.isPaused,
      elapsed: elapsed,
      fileSize: this.estimateFileSize(elapsed),
      fps: 30,
      quality: this.currentConfig.quality
    };

    this.windowManagerBridge.updateRecordingStatus(status);
  }

  /**
   * Start recording timer for UI updates
   */
  private startRecordingTimer(): void {
    this.recordingStartTime = Date.now();
    this.recordingTimer = setInterval(() => {
      this.updateRecordingStatus();
    }, 1000); // Update every second
  }

  /**
   * Stop recording timer
   */
  private stopRecordingTimer(): void {
    if (this.recordingTimer) {
      clearInterval(this.recordingTimer);
      this.recordingTimer = null;
    }
  }

  /**
   * Estimate file size for UI display
   */
  private estimateFileSize(elapsed: number): number {
    if (!this.currentConfig) return 0;
    
    const bitrate = this.getBitrateForQuality(this.currentConfig.quality);
    return Math.floor((bitrate * elapsed) / 8); // Convert bits to bytes
  }

  /**
   * Get bitrate for quality setting
   */
  private getBitrateForQuality(quality: string): number {
    const bitrates: Record<string, number> = {
      '1080p': 8000000, // 8 Mbps
      '2k': 12000000,   // 12 Mbps  
      '4k': 20000000    // 20 Mbps
    };
    return bitrates[quality] || 8000000;
  }

  /**
   * Setup recording UI overlays
   */
  private async setupRecordingUI(): Promise<void> {
    if (!this.windowManagerBridge) {
      console.warn('⚠️ WindowManagerBridge not available for UI setup');
      return;
    }

    try {
      console.log('🎛️ Setting up recording UI overlays');

      // Create recording overlay with controls, passing current webcam settings
      console.log('🎛️ Creating recording overlay with settings:', {
        position: this.currentWebcamPosition,
        size: this.currentWebcamSize,
        shape: this.currentWebcamStyle.shape
      });
      await this.windowManagerBridge.createRecordingOverlay({
        position: typeof this.currentWebcamPosition === 'string' 
          ? this.currentWebcamPosition 
          : 'top-right', // Fallback for coordinate positioning
        size: this.currentWebcamSize,
        shape: this.currentWebcamStyle.shape
      });
      console.log('✅ Recording overlay creation call completed');

      // Only create webcam preview if it doesn't already exist (to prevent duplication)
      const hasExistingPreview = await this.windowManagerBridge.hasWebcamPreview();
      if (!hasExistingPreview) {
        console.log('📹 Creating webcam preview for recording');
        await this.windowManagerBridge.createWebcamPreview();
      } else {
        console.log('📹 Using existing webcam preview window');
      }
      
      // Sync current webcam settings with the preview
      this.windowManagerBridge.updateWebcamPosition(this.currentWebcamPosition);
      
      console.log('📹 Created webcam position preview to show recording area');

      // Create recording area overlay for custom area recording
      if (this.currentConfig?.recordingArea) {
        console.log('📺 Creating recording area overlay for custom area recording');
        try {
          await this.windowManagerBridge.createRecordingAreaOverlay();
          console.log('📺 Recording area overlay created successfully');
          
          // Set recording area coordinates AFTER overlay is created
          const recordingArea = this.currentConfig.recordingArea;
          this.windowManagerBridge.setRecordingArea(recordingArea);
          console.log('📺 Recording area coordinates sent to overlay:', recordingArea);
          
          // Show the overlay with recording area boundaries
          this.windowManagerBridge.showRecordingAreaOverlay();
          console.log('📺 Recording area overlay shown with boundaries');
        } catch (error) {
          console.warn('⚠️ Failed to create recording area overlay:', error);
          // Don't fail recording if overlay creation fails
        }
      } else {
        console.log('📺 Skipping recording area overlay - fullscreen recording');
      }

      // Send initial recording status
      this.updateRecordingStatus();

      console.log('✅ Recording UI overlays created successfully');
    } catch (error) {
      console.error('❌ Failed to setup recording UI:', error);
      // Don't throw error - recording can continue without UI
    }
  }

  /**
   * Start audio level monitoring for UI
   */
  private startAudioLevelMonitoring(): void {
    if (!this.audioMonitor || !this.audioContext || !this.systemGain || !this.micGain) {
      console.warn('⚠️ Audio monitoring not available');
      return;
    }

    try {
      console.log('🎵 Starting audio level monitoring');
      
      // Pass muted state callback to audio monitor
      const getMutedState = () => ({
        micMuted: this.isMicMuted,
        systemMuted: this.isSystemMuted
      });
      
      this.audioMonitor.start(this.audioContext, this.systemGain, this.micGain, getMutedState);
      
      this.audioMonitor.on('levels-update', (levels) => {
        if (this.windowManagerBridge) {
          this.windowManagerBridge.updateAudioLevels(levels);
        }
      });

      console.log('✅ Audio level monitoring started');
    } catch (error) {
      console.error('❌ Failed to start audio monitoring:', error);
    }
  }

  /**
   * Stop audio level monitoring
   */
  private stopAudioLevelMonitoring(): void {
    if (this.audioMonitor) {
      console.log('🛑 Stopping audio level monitoring');
      this.audioMonitor.stop();
    }
  }

  /**
   * Cleanup UI overlays and services
   */
  private cleanupUIOverlays(): void {
    console.log('🧹 Cleaning up UI overlays');
    
    if (this.windowManagerBridge) {
      // Hide recording area overlay if it was shown
      if (this.currentConfig?.recordingArea) {
        console.log('📺 Hiding recording area overlay');
        this.windowManagerBridge.hideRecordingAreaOverlay();
      }
      
      this.windowManagerBridge.closeAllOverlays();
    }
    
    if (this.audioMonitor) {
      this.audioMonitor.reset();
    }
    
    // Reset UI state
    this.currentConfig = null;
    this.recordingStartTime = 0;
    this.currentWebcamPosition = 'top-right';
    this.currentWebcamSize = 'medium';
    
    console.log('✅ UI overlays cleanup completed');
  }

  async startComposedRecording(
    screenStream: MediaStream,
    webcamStream: MediaStream | null,
    config: ComposedRecordingConfig & { format?: 'webm' | 'mp4' },
    microphoneStream?: MediaStream | null
  ): Promise<void> {
    if (this.isRecording) {
      throw new Error('Composed recording already in progress');
    }

    // ⚡ PERFORMANCE BREAKTHROUGH: Check if this is area recording
    const isAreaRecording = !!config.recordingArea;
    
    if (isAreaRecording) {
      console.log('🚀 AREA RECORDING - Using pure screen capture (30% CPU)');
      await this.startPureScreenRecording(screenStream, config, microphoneStream);
    } else {
      console.log('🎬 FULL SCREEN - Using composition for webcam overlay');
      await this.startCompositionRecording(screenStream, webcamStream, config, microphoneStream);
    }
  }

  /**
   * ⚡ PURE SCREEN RECORDING - No canvas composition (30% CPU like full-screen)
   */
  private async startPureScreenRecording(
    screenStream: MediaStream,
    config: ComposedRecordingConfig & { format?: 'webm' | 'mp4' },
    microphoneStream?: MediaStream | null
  ): Promise<void> {
    console.log('🚀 PURE SCREEN RECORDING - Zero composition overhead!');
    
    // Store config
    this.currentConfig = config;
    
    // Store recording metadata for post-processing
    this.storeRecordingMetadata();
    
    console.log('📐 Area will be cropped in post-processing:', {
      x: config.recordingArea!.x,
      y: config.recordingArea!.y,
      width: config.recordingArea!.width,
      height: config.recordingArea!.height,
      aspectRatio: (config.recordingArea!.width / config.recordingArea!.height).toFixed(2)
    });

    // Create mixed audio stream if microphone available
    let recordingStream = screenStream;
    
    if (microphoneStream) {
      console.log('🎛️ Creating mixed audio for pure recording...');
      try {
        const mixedAudioStream = await this.createMixedAudioStream(screenStream, microphoneStream);
        if (mixedAudioStream) {
          const videoTracks = screenStream.getVideoTracks();
          const audioTracks = mixedAudioStream.getAudioTracks();
          recordingStream = new MediaStream([...videoTracks, ...audioTracks]);
          console.log('✅ Pure screen stream with mixed audio');
        }
      } catch (audioError) {
        console.error('❌ Audio mixing failed, using screen audio:', audioError);
      }
    }

    // Create MediaRecorder directly on screen stream (NO CANVAS!)
    const recordingOptions = this.getRecordingOptions(config);
    this.recorder = new MediaRecorder(recordingStream, recordingOptions);
    
    console.log('🎯 MediaRecorder created - DIRECT screen stream, no composition!');

    // Set up data collection
    this.chunks = [];
    this.recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    // Start recording first (pure screen capture - 30% CPU!)
    this.recorder.start(1000);
    this.isRecording = true;
    this.recordingStartTime = Date.now();

    // Set webcam position for UI
    this.currentWebcamPosition = config.webcamPosition;
    this.currentWebcamSize = config.webcamSize;

    // Setup recording UI overlays (visual only, no recording impact)
    await this.setupRecordingUI();

    // Start monitoring and timers
    this.startRecordingTimer();
    this.startAudioLevelMonitoring();

    // Notify overlay that recording started
    if (this.windowManagerBridge) {
      console.log('📡 Sending recording-started confirmation to overlay');
      this.windowManagerBridge.sendRecordingStarted();
    }

    console.log('🚀 PURE SCREEN RECORDING ACTIVE - 30% CPU achieved!');
  }

  /**
   * COMPOSITION RECORDING - For full-screen with webcam overlay
   */
  private async startCompositionRecording(
    screenStream: MediaStream,
    webcamStream: MediaStream | null,
    config: ComposedRecordingConfig & { format?: 'webm' | 'mp4' },
    microphoneStream?: MediaStream | null
  ): Promise<void> {
    console.log('🎬 Starting composition recording for webcam overlay...');

    // Store config for UI updates
    this.currentConfig = config;
    this.currentWebcamPosition = config.webcamPosition;
    this.currentWebcamSize = config.webcamSize;

    // Apply webcam style from config if provided
    if (config.webcamStyle) {
      this.currentWebcamStyle = config.webcamStyle;
      console.log('🎨 Applied webcam style from config:', config.webcamStyle.shape);
    }

    // Set recording area for webcam positioning (use custom area if provided, otherwise default to full screen)
    // This ensures webcam positioning is relative to the recording area, not the entire screen
    if (this.windowManagerBridge) {
      const displays = window.screen;
      const recordingArea = config.recordingArea || {
        x: 0,
        y: 0,
        width: displays.width,
        height: displays.height
      };
      this.windowManagerBridge.setRecordingArea(recordingArea);
      console.log('📐 Set recording area for WindowManager:', recordingArea);
      
      if (config.recordingArea) {
        console.log('🎯 CUSTOM AREA RECORDING - Area coordinates:', {
          x: config.recordingArea.x,
          y: config.recordingArea.y,
          width: config.recordingArea.width,
          height: config.recordingArea.height,
          aspectRatio: (config.recordingArea.width / config.recordingArea.height).toFixed(2)
        });
      } else {
        console.log('📏 FULL SCREEN RECORDING - Using display dimensions:', recordingArea);
      }
    }

    // Create canvas for composition
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    
    const { width, height } = this.getCanvasDimensions(config.quality);
    this.canvas.width = width;
    this.canvas.height = height;

    console.log(`🎨 Canvas setup: ${width}x${height}`);

    // Create video elements
    this.screenVideo = document.createElement('video');
    this.screenVideo.srcObject = screenStream;
    this.screenVideo.muted = true;
    this.screenVideo.playsInline = true;
    this.screenVideo.autoplay = true;
    
    // Force play to ensure video loads properly
    try {
      await this.screenVideo.play();
      console.log('🖥️ Screen video play initiated');
    } catch (error) {
      console.log('⚠️ Screen autoplay failed, but continuing:', error);
    }

    // ⚡ PHASE 3: Store recording metadata for post-processing
    this.storeRecordingMetadata();

    // ⚡ TEMPORARY: Disable webcam to focus on area recording performance testing
    if (webcamStream) {
      console.log('📹 TEMP: Webcam disabled for performance testing - ignoring webcam stream');
      webcamStream.getTracks().forEach(track => track.stop());
      webcamStream = null;
    }

    // Quick video readiness check with shorter timeout
    console.log('📺 Checking video sources...');
    console.log('📺 Screen video state:', this.screenVideo.readyState);
    // Note: Webcam video is now handled by floating window

    // Wait briefly for videos to start loading, but don't block indefinitely
    const quickLoadTimeout = 2000; // Reduced to 2 seconds
    
    try {
      await Promise.race([
        new Promise<void>((resolve) => {
          // Give videos a moment to initialize
          setTimeout(() => {
            console.log('📺 Video initialization timeout reached, continuing...');
            resolve();
          }, quickLoadTimeout);
        }),
        Promise.all([
          new Promise<void>((resolve) => {
            if (this.screenVideo!.readyState >= 1) { // Changed from >= 2 to >= 1 (HAVE_METADATA)
              console.log('✅ Screen video ready');
              resolve();
            } else {
              this.screenVideo!.addEventListener('loadedmetadata', () => {
                console.log('✅ Screen video metadata loaded');
                resolve();
              }, { once: true });
            }
          }),
          // Webcam now handled by floating window, so always resolve
          Promise.resolve()
        ])
      ]);
      
      console.log('📺 Video sources ready');
    } catch (error) {
      console.log('⚠️ Video loading timeout - continuing anyway:', error);
    }

    // Get canvas stream - simplified creation
    console.log('🎨 Creating canvas stream...');
    
    let canvasStream: MediaStream;
    try {
      canvasStream = this.canvas!.captureStream(15); // 15fps for better performance
      console.log('✅ Canvas stream created successfully');
    } catch (error) {
      console.error('❌ Canvas stream creation failed:', error);
      throw new Error(`Failed to create canvas stream: ${error.message}`);
    }
    
    // Debug: Log all available tracks
    console.log('📊 Screen stream tracks:', {
      video: screenStream.getVideoTracks().length,
      audio: screenStream.getAudioTracks().length,
      audioDetails: screenStream.getAudioTracks().map(t => ({ 
        id: t.id, 
        label: t.label, 
        enabled: t.enabled, 
        muted: t.muted 
      }))
    });

    if (webcamStream) {
      console.log('📊 Webcam stream tracks:', {
        video: webcamStream.getVideoTracks().length,
        audio: webcamStream.getAudioTracks().length,
        audioDetails: webcamStream.getAudioTracks().map(t => ({ 
          id: t.id, 
          label: t.label, 
          enabled: t.enabled, 
          muted: t.muted 
        }))
      });
    }

    // CREATE PROPERLY MIXED AUDIO using AudioContext with better error handling
    console.log('🎛️ Creating mixed audio stream...');
    
    let mixedAudioStream: MediaStream | null = null;
    try {
      // Reduce timeout to prevent hanging
      const audioTimeout = new Promise<MediaStream | null>((_, reject) => {
        setTimeout(() => reject(new Error('Audio mixing timeout after 3 seconds')), 3000);
      });
      
      mixedAudioStream = await Promise.race([
        this.createMixedAudioStream(screenStream, microphoneStream),
        audioTimeout
      ]);
    } catch (error) {
      console.error('⚠️ Audio mixing failed, continuing without mixed audio:', error);
      mixedAudioStream = null;
    }
    
    if (mixedAudioStream) {
      // Add the properly mixed audio tracks to canvas stream
      mixedAudioStream.getAudioTracks().forEach((track, index) => {
        console.log(`➕ Adding mixed audio track ${index + 1}:`, track.label);
        canvasStream.addTrack(track);
      });

      console.log('✅ Mixed audio added to canvas stream:', {
        totalAudioTracks: canvasStream.getAudioTracks().length,
        sampleRate: this.audioContext?.sampleRate
      });
    } else {
      console.log('⚠️ No mixed audio stream created');
    }

    // Create recorder
    const options = this.getRecordingOptions(config);
    this.recorder = new MediaRecorder(canvasStream, options);
    
    this.chunks = [];
    this.recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    // Start recording
    this.recorder.start(1000); // Collect data every second
    this.isRecording = true;
    
    // Reset muted state for new recording
    this.isMicMuted = false;
    this.isSystemMuted = false;

    // Start composition loop
    this.startCompositionLoop(config);

    // Setup recording UI overlays
    await this.setupRecordingUI();

    // Start monitoring and timers
    this.startRecordingTimer();
    this.startAudioLevelMonitoring();

    // 🔒 CORRUPTION FIX: Notify overlay that recording has actually started
    if (this.windowManagerBridge) {
      console.log('📡 Sending recording-started confirmation to overlay');
      this.windowManagerBridge.sendRecordingStarted();
    }

    console.log('✅ Real-time composed recording started with UI overlays!');
  }

  async stopComposedRecording(): Promise<Blob> {
    if (!this.isRecording || !this.recorder) {
      throw new Error('No composed recording in progress');
    }

    console.log('🛑 Stopping real-time composed recording...');

    // Stop UI monitoring and timers first
    this.stopRecordingTimer();
    this.stopAudioLevelMonitoring();

    return new Promise((resolve, reject) => {
      if (!this.recorder) {
        reject(new Error('No recorder available'));
        return;
      }

      this.recorder.onstop = async () => {
        try {
          const fullScreenBlob = new Blob(this.chunks, { 
            type: this.recorder!.mimeType 
          });
          
          console.log('✅ Full screen recording completed:', {
            size: `${(fullScreenBlob.size / 1024 / 1024).toFixed(1)}MB`,
            duration: `${this.chunks.length}s (estimated)`
          });

          // ⚡ PHASE 3: OBS-style immediate save and background processing
          await this.handleRecordingCompletion(fullScreenBlob);

          // Cleanup UI overlays and services
          this.cleanupUIOverlays();
          this.cleanup();
          resolve(fullScreenBlob);
          
        } catch (error) {
          console.error('❌ Recording completion handling failed:', error);
          this.cleanupUIOverlays();
          this.cleanup();
          reject(error);
        }
      };

      this.recorder.onerror = (error) => {
        console.error('Recorder error:', error);
        this.cleanupUIOverlays();
        this.cleanup();
        reject(error);
      };

      // Stop recording
      this.recorder.stop();
    });
  }

  /**
   * ⚡ PHASE 3: Handle recording completion with OBS-style immediate save and background processing
   */
  private async handleRecordingCompletion(fullScreenBlob: Blob): Promise<void> {
    console.log('🎬 handleRecordingCompletion called with blob size:', (fullScreenBlob.size / 1024 / 1024).toFixed(1), 'MB');
    console.log('🔍 Recording metadata:', this.recordingMetadata);
    
    // ⚡ NEW APPROACH: Don't save immediately - let the normal save dialog handle it
    // The save dialog will create the temp file, and we'll replace it when cropping completes
    
    // If we have a recording area, start background cropping to replace the saved file
    if (this.recordingMetadata?.recordingArea && this.processingQueue) {
      console.log('✂️ Area recording detected - will crop user\'s saved file when ready');
      
      // Store the blob for when we get the save path
      this.pendingCropBlob = fullScreenBlob;
      this.pendingCropMetadata = this.recordingMetadata;
      
      console.log('📋 Background cropping will start after user saves the file');
      
    } else {
      console.log('🎯 Full screen recording - no cropping needed');
    }
  }

  /**
   * ⚡ PHASE 3: Called after user saves the file to start background cropping
   */
  public async startBackgroundCropping(savedFilePath: string): Promise<void> {
    if (!this.pendingCropBlob || !this.pendingCropMetadata || !this.processingQueue) {
      console.log('🔍 No pending crop job - this was a full-screen recording');
      return;
    }

    console.log('🚀 Starting background cropping for saved file:', savedFilePath);
    
    try {
      // Generate unique filename for processing
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const processingFileName = `crop_${timestamp}.webm`;
      
      // Add job to processing queue - try FFmpeg first, fallback to Canvas if needed
      const jobId = await this.processingQueue.add(
        processingFileName,
        this.pendingCropBlob,
        this.pendingCropMetadata.recordingArea!,
        { method: 'ffmpeg', preserveAudio: true },
        'high'
      );

      console.log(`📋 Background crop job started: ${jobId}`);
      console.log('💡 When complete, your saved file will be replaced with the cropped version');
      
      // Store the file path for replacement
      this.savedFilePath = savedFilePath;
      
    } catch (error) {
      console.error('❌ Failed to start background cropping:', error);
    }
  }

  private cleanup(): void {
    // Stop composition loop
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    // Clean up video elements
    if (this.screenVideo) {
      this.screenVideo.srcObject = null;
      this.screenVideo = null;
    }

    // Note: Webcam is now handled by floating window, no cleanup needed here

    // Clean up audio mixing components
    if (this.audioDestination) {
      this.audioDestination.disconnect();
      this.audioDestination = null;
    }

    if (this.systemGain) {
      this.systemGain.disconnect();
      this.systemGain = null;
    }

    if (this.micGain) {
      this.micGain.disconnect();
      this.micGain = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(error => {
        console.warn('Error closing AudioContext:', error);
      });
      this.audioContext = null;
    }

    // Clean up canvas
    this.canvas = null;
    this.ctx = null;

    // Reset recording state
    this.recorder = null;
    this.chunks = [];
    this.isRecording = false;
    this.isPaused = false;
    
    // DON'T reset recording metadata here - it's needed for background cropping
    // Only reset pending crop data that's not needed anymore
    // this.recordingMetadata = null; // Keep this for hasAreaRecording() check
    this.latestCroppedBlob = null;
    // Keep pendingCropBlob, pendingCropMetadata, savedFilePath for background processing

    console.log('🧹 Composed recording cleanup completed (including audio mixing)');
  }

  pauseRecording(): void {
    if (this.recorder && this.isRecording) {
      this.recorder.pause();
      console.log('⏸️ Composed recording paused');
    }
  }

  resumeRecording(): void {
    if (this.recorder && this.isRecording) {
      this.recorder.resume();
      console.log('▶️ Composed recording resumed');
    }
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  /**
   * Check if the current recording has area recording data for post-processing
   */
  hasAreaRecording(): boolean {
    const configArea = !!this.currentConfig?.recordingArea;
    const metadataArea = !!this.recordingMetadata?.recordingArea;
    const result = configArea || metadataArea;
    
    console.log('🔍 hasAreaRecording() debug:', {
      configArea,
      metadataArea,
      result,
      currentConfig: !!this.currentConfig,
      recordingMetadata: !!this.recordingMetadata
    });
    
    return result;
  }
}