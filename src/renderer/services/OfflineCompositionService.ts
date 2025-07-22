import { VideoQuality } from '../types';

interface CompositionOptions {
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  quality: VideoQuality;
}

export class OfflineCompositionService {
  private static instance: OfflineCompositionService;
  
  public static getInstance(): OfflineCompositionService {
    if (!OfflineCompositionService.instance) {
      OfflineCompositionService.instance = new OfflineCompositionService();
    }
    return OfflineCompositionService.instance;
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
    const sizeFactors = {
      small: 0.12,
      medium: 0.16,
      large: 0.20
    };

    const webcamWidth = canvasWidth * sizeFactors[size];
    const aspectRatio = 16 / 9;
    const webcamHeight = webcamWidth / aspectRatio;

    return {
      width: Math.round(webcamWidth),
      height: Math.round(webcamHeight)
    };
  }

  private getWebcamPosition(
    position: CompositionOptions['webcamPosition'],
    webcamWidth: number,
    webcamHeight: number,
    canvasWidth: number,
    canvasHeight: number
  ): { x: number; y: number } {
    const margin = 20;

    switch (position) {
      case 'top-right':
        return { x: canvasWidth - webcamWidth - margin, y: margin };
      case 'top-left':
        return { x: margin, y: margin };
      case 'bottom-right':
        return { x: canvasWidth - webcamWidth - margin, y: canvasHeight - webcamHeight - margin };
      case 'bottom-left':
        return { x: margin, y: canvasHeight - webcamHeight - margin };
    }
  }

  async composeOffline(
    screenBlob: Blob,
    webcamBlob: Blob | undefined,
    options: CompositionOptions
  ): Promise<Blob> {
    console.log('🎨 Starting WebWorker-based offline composition...');

    if (!webcamBlob) {
      // No webcam, return screen recording as-is
      console.log('✅ No webcam - returning screen recording directly');
      return screenBlob;
    }

    // Use FileReader to convert blobs to ArrayBuffers to avoid CSP issues
    const screenBuffer = await this.blobToArrayBuffer(screenBlob);
    const webcamBuffer = await this.blobToArrayBuffer(webcamBlob);

    // Create new blobs from buffers (this refreshes the blob URLs)
    const freshScreenBlob = new Blob([screenBuffer], { type: screenBlob.type });
    const freshWebcamBlob = new Blob([webcamBuffer], { type: webcamBlob.type });

    return this.composeWithCanvas(freshScreenBlob, freshWebcamBlob, options);
  }

  private async blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Failed to read blob'));
      reader.readAsArrayBuffer(blob);
    });
  }

  private async composeWithCanvas(
    screenBlob: Blob,
    webcamBlob: Blob,
    options: CompositionOptions
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      
      const { width, height } = this.getCanvasDimensions(options.quality);
      canvas.width = width;
      canvas.height = height;

      const screenVideo = document.createElement('video');
      const webcamVideo = document.createElement('video');

      let screenLoaded = false;
      let webcamLoaded = false;

      const checkReady = () => {
        if (screenLoaded && webcamLoaded) {
          this.startOfflineComposition(
            canvas, 
            ctx, 
            screenVideo, 
            webcamVideo, 
            options
          ).then(resolve).catch(reject);
        }
      };

      // Load screen video with error handling
      screenVideo.onloadeddata = () => {
        console.log('📺 Screen video loaded successfully');
        screenLoaded = true;
        checkReady();
      };
      
      screenVideo.onerror = (error) => {
        console.error('Screen video load error:', error);
        reject(new Error('Failed to load screen video for composition'));
      };

      // Load webcam video with error handling
      webcamVideo.onloadeddata = () => {
        console.log('📹 Webcam video loaded successfully');
        webcamLoaded = true;
        checkReady();
      };
      
      webcamVideo.onerror = (error) => {
        console.error('Webcam video load error:', error);
        reject(new Error('Failed to load webcam video for composition'));
      };

      // Set video sources with fresh blob URLs
      try {
        const screenUrl = URL.createObjectURL(screenBlob);
        const webcamUrl = URL.createObjectURL(webcamBlob);
        
        console.log('🔗 Creating video URLs for composition...');
        screenVideo.src = screenUrl;
        webcamVideo.src = webcamUrl;
        
        // Configure videos for composition
        screenVideo.muted = true;
        webcamVideo.muted = true;
        screenVideo.playsInline = true;
        webcamVideo.playsInline = true;
        screenVideo.crossOrigin = 'anonymous';
        webcamVideo.crossOrigin = 'anonymous';

        // Clean up URLs after videos are loaded
        screenVideo.addEventListener('loadeddata', () => {
          URL.revokeObjectURL(screenUrl);
        }, { once: true });
        
        webcamVideo.addEventListener('loadeddata', () => {
          URL.revokeObjectURL(webcamUrl);
        }, { once: true });

      } catch (error) {
        console.error('Error creating blob URLs:', error);
        reject(new Error('Failed to create video URLs for composition'));
      }
    });
  }

  private async startOfflineComposition(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    screenVideo: HTMLVideoElement,
    webcamVideo: HTMLVideoElement,
    options: CompositionOptions
  ): Promise<Blob> {
    console.log('🎬 Processing offline composition frames...');

    const webcamDimensions = this.getWebcamDimensions(options.webcamSize, canvas.width);
    const webcamPosition = this.getWebcamPosition(
      options.webcamPosition,
      webcamDimensions.width,
      webcamDimensions.height,
      canvas.width,
      canvas.height
    );

    // Use canvas stream for final composition with better settings
    const stream = canvas.captureStream(30);
    
    // Use the same codec priority as SeparateRecordingService
    const getBestMimeType = (): string => {
      const types = [
        'video/webm;codecs=h264,opus',
        'video/mp4;codecs=h264,aac',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4'
      ];
      
      for (const type of types) {
        if (MediaRecorder.isTypeSupported(type)) {
          console.log('Using MIME type for offline composition:', type);
          return type;
        }
      }
      return 'video/webm;codecs=vp9,opus'; // fallback
    };

    const recorder = new MediaRecorder(stream, {
      mimeType: getBestMimeType(),
      videoBitsPerSecond: options.quality === '4k' ? 20000000 : 
                         options.quality === '2k' ? 12000000 : 8000000,
      audioBitsPerSecond: 256000 // Match our improved audio quality
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        const finalBlob = new Blob(chunks, { type: 'video/webm' });
        console.log('✅ Offline composition completed:', `${(finalBlob.size / 1024 / 1024).toFixed(1)}MB`);
        resolve(finalBlob);
      };

      recorder.onerror = reject;

      // Start recording the composition
      recorder.start();

      // Synchronize and play both videos
      const startTime = Math.max(screenVideo.duration, webcamVideo.duration);
      
      const renderLoop = () => {
        if (screenVideo.ended || webcamVideo.ended) {
          recorder.stop();
          return;
        }

        // Clear canvas
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw screen video (full canvas)
        ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);

        // Draw webcam video (overlay, mirrored)
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(
          webcamVideo,
          -(webcamPosition.x + webcamDimensions.width),
          webcamPosition.y,
          webcamDimensions.width,
          webcamDimensions.height
        );
        ctx.restore();

        requestAnimationFrame(renderLoop);
      };

      // Start playback and composition
      screenVideo.play();
      webcamVideo.play();
      renderLoop();
    });
  }

  // Simple method for immediate use - just save both files separately for now
  async saveSeperateFiles(
    screenBlob: Blob,
    webcamBlob: Blob | undefined,
    baseName: string
  ): Promise<{ screenFile: string; webcamFile?: string }> {
    // For now, just return the blobs as separate files
    // User can combine them manually or we can add FFmpeg later
    
    const screenFileName = `${baseName}_screen.webm`;
    const webcamFileName = webcamBlob ? `${baseName}_webcam.webm` : undefined;

    console.log('💾 Saving separate recording files:', {
      screen: screenFileName,
      webcam: webcamFileName || 'none'
    });

    return {
      screenFile: screenFileName,
      webcamFile: webcamFileName
    };
  }
}