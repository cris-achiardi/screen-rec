import { VideoQuality } from '../types';

interface CompositionSettings {
  quality: VideoQuality;
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  webcamEnabled: boolean;
}

interface WorkerMessage {
  type: string;
  payload?: any;
  success?: boolean;
  error?: string;
}

export class GPUComposerWorker {
  private static instance: GPUComposerWorker;
  private worker: Worker | null = null;
  private canvas: HTMLCanvasElement;
  private offscreenCanvas: OffscreenCanvas | null = null;
  private context: CanvasRenderingContext2D;
  private screenVideo: HTMLVideoElement;
  private webcamVideo: HTMLVideoElement;
  private composedStream: MediaStream | null = null;
  private animationFrame: number | null = null;
  private isInitialized = false;
  private isComposing = false;

  public static getInstance(): GPUComposerWorker {
    if (!GPUComposerWorker.instance) {
      GPUComposerWorker.instance = new GPUComposerWorker();
    }
    return GPUComposerWorker.instance;
  }

  private constructor() {
    // Create canvas for final output
    this.canvas = document.createElement('canvas');
    this.context = this.canvas.getContext('2d')!;
    
    // Create video elements
    this.screenVideo = document.createElement('video');
    this.webcamVideo = document.createElement('video');
    
    // Configure video elements
    this.screenVideo.autoplay = true;
    this.screenVideo.muted = true;
    this.screenVideo.playsInline = true;
    this.screenVideo.crossOrigin = 'anonymous';
    
    this.webcamVideo.autoplay = true;
    this.webcamVideo.muted = true;
    this.webcamVideo.playsInline = true;
    this.webcamVideo.crossOrigin = 'anonymous';

    this.initializeWorker();
  }

  private async initializeWorker(): Promise<void> {
    try {
      // Check if OffscreenCanvas is supported
      if (typeof OffscreenCanvas === 'undefined') {
        throw new Error('OffscreenCanvas not supported');
      }

      // Create worker
      this.worker = new Worker(
        new URL('../workers/gpuCompositionWorker.ts', import.meta.url),
        { type: 'module' }
      );

      this.worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
        this.handleWorkerMessage(e.data);
      };

      this.worker.onerror = (error) => {
        console.error('Worker error:', error);
        this.worker = null;
      };

      console.log('GPU Composer Worker initialized');
    } catch (error) {
      console.warn('Failed to initialize GPU Worker:', error);
      this.worker = null;
    }
  }

  private handleWorkerMessage(message: WorkerMessage): void {
    switch (message.type) {
      case 'initialized':
        this.isInitialized = message.success || false;
        if (!this.isInitialized) {
          console.warn('Worker initialization failed:', message.error);
        } else {
          console.log('Worker initialized successfully with', message.payload?.webglVersion);
        }
        break;
      
      case 'frameRendered':
        // Handle rendered frame from worker
        if (message.payload) {
          this.handleRenderedFrame(message.payload);
        }
        break;
        
      case 'performance':
        console.log('Worker performance update:', message.payload);
        break;
        
      case 'stopped':
        this.isComposing = false;
        console.log('Worker composition stopped');
        break;
        
      default:
        console.log('Unknown worker message:', message.type);
    }
  }

  private handleRenderedFrame(payload: { imageData: Uint8ClampedArray, width: number, height: number }): void {
    // Convert ImageData back to canvas
    const imageData = new ImageData(payload.imageData, payload.width, payload.height);
    this.context.putImageData(imageData, 0, 0);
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

  private async captureFrameAsImageBitmap(video: HTMLVideoElement): Promise<ImageBitmap | null> {
    if (video.readyState < 2 || video.videoWidth === 0) return null;
    
    try {
      // Create temporary canvas to capture frame
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = video.videoWidth;
      tempCanvas.height = video.videoHeight;
      const tempContext = tempCanvas.getContext('2d')!;
      tempContext.drawImage(video, 0, 0);
      
      // Convert to ImageBitmap for efficient transfer
      return await createImageBitmap(tempCanvas);
    } catch (error) {
      console.warn('Failed to capture frame as ImageBitmap:', error);
      return null;
    }
  }

  private async startCompositionLoop(settings: CompositionSettings): Promise<void> {
    if (!this.worker || !this.isInitialized) {
      throw new Error('Worker not initialized');
    }

    this.isComposing = true;
    let targetFPS = 30;
    let frameInterval = 1000 / targetFPS;
    let lastFrameTime = 0;

    const renderFrame = async (currentTime: number) => {
      if (!this.isComposing) return;

      if (currentTime - lastFrameTime >= frameInterval) {
        try {
          // Capture frames as ImageBitmaps
          const screenBitmap = await this.captureFrameAsImageBitmap(this.screenVideo);
          
          if (screenBitmap) {
            const payload: any = { screenImageBitmap: screenBitmap };
            
            // Add webcam frame if enabled
            if (settings.webcamEnabled) {
              const webcamBitmap = await this.captureFrameAsImageBitmap(this.webcamVideo);
              if (webcamBitmap) {
                payload.webcamImageBitmap = webcamBitmap;
              }
            }

            // Send to worker for GPU processing
            this.worker!.postMessage({
              type: 'compose',
              payload
            }, [screenBitmap, payload.webcamImageBitmap].filter(Boolean)); // Transfer bitmaps
            
            lastFrameTime = currentTime;
          }
        } catch (error) {
          console.warn('Frame processing error:', error);
        }
      }

      this.animationFrame = requestAnimationFrame(renderFrame);
    };

    this.animationFrame = requestAnimationFrame(renderFrame);
  }

  private stopCompositionLoop(): void {
    this.isComposing = false;
    
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    if (this.worker) {
      this.worker.postMessage({ type: 'stop' });
    }
  }

  async composeStreams(
    screenStream: MediaStream,
    webcamStream: MediaStream | null,
    settings: CompositionSettings
  ): Promise<MediaStream> {
    if (!this.worker) {
      throw new Error('WebWorker not available - falling back to main thread GPU composition');
    }

    console.log('Starting WebWorker GPU-accelerated stream composition');

    // Set up canvas dimensions
    const { width, height } = this.getCanvasDimensions(settings.quality);
    this.canvas.width = width;
    this.canvas.height = height;

    // Initialize OffscreenCanvas and transfer to worker
    if (!this.offscreenCanvas) {
      this.offscreenCanvas = this.canvas.transferControlToOffscreen();
      
      // Initialize worker with OffscreenCanvas
      this.worker.postMessage({
        type: 'init',
        payload: {
          canvas: this.offscreenCanvas,
          settings
        }
      }, [this.offscreenCanvas]);

      // Wait for initialization
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Worker initialization timeout')), 5000);
        
        const checkInit = () => {
          if (this.isInitialized) {
            clearTimeout(timeout);
            resolve();
          } else {
            setTimeout(checkInit, 100);
          }
        };
        
        checkInit();
      });
    }

    // Set up video sources
    this.screenVideo.srcObject = screenStream;
    if (webcamStream) {
      this.webcamVideo.srcObject = webcamStream;
    }

    // Wait for videos to be ready
    await Promise.all([
      new Promise<void>((resolve) => {
        if (this.screenVideo.readyState >= 2) {
          resolve();
        } else {
          this.screenVideo.addEventListener('loadeddata', () => resolve(), { once: true });
        }
      }),
      webcamStream ? new Promise<void>((resolve) => {
        if (this.webcamVideo.readyState >= 2) {
          resolve();
        } else {
          this.webcamVideo.addEventListener('loadeddata', () => resolve(), { once: true });
        }
      }) : Promise.resolve()
    ]);

    // Start composition loop
    await this.startCompositionLoop(settings);

    // Create stream from canvas
    const frameRate = 30;
    this.composedStream = this.canvas.captureStream(frameRate);

    // Add audio tracks
    const screenAudioTracks = screenStream.getAudioTracks();
    screenAudioTracks.forEach(track => {
      this.composedStream!.addTrack(track.clone());
    });

    if (webcamStream) {
      const webcamAudioTracks = webcamStream.getAudioTracks();
      webcamAudioTracks.forEach(track => {
        this.composedStream!.addTrack(track.clone());
      });
    }

    console.log('WebWorker GPU composition started successfully:', {
      videoTracks: this.composedStream.getVideoTracks().length,
      audioTracks: this.composedStream.getAudioTracks().length,
      canvasSize: `${width}x${height}`,
      workerEnabled: true
    });

    return this.composedStream;
  }

  updateSettings(settings: CompositionSettings): void {
    if (this.worker && this.isInitialized) {
      this.worker.postMessage({
        type: 'updateSettings',
        payload: settings
      });
    }
    console.log('Updated WebWorker GPU composition settings:', settings);
  }

  stopComposition(): void {
    console.log('Stopping WebWorker GPU stream composition');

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

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  isGPUSupported(): boolean {
    return this.worker !== null && typeof OffscreenCanvas !== 'undefined';
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}