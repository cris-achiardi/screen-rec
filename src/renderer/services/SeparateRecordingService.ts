import { RecordingConfig } from '../types';

interface SeparateRecording {
  screenRecorder?: MediaRecorder;
  webcamRecorder?: MediaRecorder;
  screenChunks: Blob[];
  webcamChunks: Blob[];
  startTime: number;
}

export class SeparateRecordingService {
  private static instance: SeparateRecordingService;
  private currentRecording: SeparateRecording | null = null;
  
  public static getInstance(): SeparateRecordingService {
    if (!SeparateRecordingService.instance) {
      SeparateRecordingService.instance = new SeparateRecordingService();
    }
    return SeparateRecordingService.instance;
  }

  private getBestMimeType(): string {
    // Prioritize hardware-accelerated codecs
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
        console.log('Using MIME type for separate recording:', type);
        return type;
      }
    }
    
    return '';
  }

  private getRecordingOptions(config: RecordingConfig): MediaRecorderOptions {
    const options: MediaRecorderOptions = {
      mimeType: this.getBestMimeType()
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
    
    options.audioBitsPerSecond = 256000; // 256 kbps for better audio quality
    return options;
  }

  async startSeparateRecording(
    screenStream: MediaStream,
    webcamStream: MediaStream | null,
    config: RecordingConfig
  ): Promise<void> {
    if (this.currentRecording) {
      throw new Error('Recording already in progress');
    }

    console.log('🎬 Starting separate recording strategy - NO real-time composition!');

    this.currentRecording = {
      screenChunks: [],
      webcamChunks: [],
      startTime: Date.now()
    };

    const options = this.getRecordingOptions(config);

    try {
      // Record screen stream
      console.log('📺 Starting screen recording...');
      this.currentRecording.screenRecorder = new MediaRecorder(screenStream, options);
      
      this.currentRecording.screenRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.currentRecording!.screenChunks.push(event.data);
        }
      };

      this.currentRecording.screenRecorder.start(1000); // Collect data every second

      // Record webcam stream if available
      if (webcamStream) {
        console.log('📹 Starting webcam recording...');
        this.currentRecording.webcamRecorder = new MediaRecorder(webcamStream, {
          ...options,
          videoBitsPerSecond: 4000000 // Lower bitrate for webcam
        });
        
        this.currentRecording.webcamRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            this.currentRecording!.webcamChunks.push(event.data);
          }
        };

        this.currentRecording.webcamRecorder.start(1000);
      }

      console.log('✅ Separate recording started - main thread free!');
    } catch (error) {
      this.currentRecording = null;
      throw error;
    }
  }

  async stopSeparateRecording(): Promise<{
    screenBlob: Blob;
    webcamBlob?: Blob;
    duration: number;
  }> {
    if (!this.currentRecording) {
      throw new Error('No recording in progress');
    }

    console.log('🛑 Stopping separate recording...');

    const recording = this.currentRecording;
    const duration = Date.now() - recording.startTime;

    // Stop screen recording
    const screenPromise = new Promise<Blob>((resolve) => {
      if (recording.screenRecorder) {
        recording.screenRecorder.onstop = () => {
          const screenBlob = new Blob(recording.screenChunks, { 
            type: recording.screenRecorder!.mimeType 
          });
          resolve(screenBlob);
        };
        recording.screenRecorder.stop();
      }
    });

    // Stop webcam recording if exists
    const webcamPromise = recording.webcamRecorder ? new Promise<Blob>((resolve) => {
      recording.webcamRecorder!.onstop = () => {
        const webcamBlob = new Blob(recording.webcamChunks, { 
          type: recording.webcamRecorder!.mimeType 
        });
        resolve(webcamBlob);
      };
      recording.webcamRecorder!.stop();
    }) : Promise.resolve(undefined);

    // Wait for both recordings to finish
    const [screenBlob, webcamBlob] = await Promise.all([screenPromise, webcamPromise]);

    this.currentRecording = null;

    console.log('✅ Separate recording stopped:', {
      screenSize: `${(screenBlob.size / 1024 / 1024).toFixed(1)}MB`,
      webcamSize: webcamBlob ? `${(webcamBlob.size / 1024 / 1024).toFixed(1)}MB` : 'N/A',
      duration: `${(duration / 1000).toFixed(1)}s`
    });

    return {
      screenBlob,
      webcamBlob,
      duration
    };
  }

  pauseRecording(): void {
    if (this.currentRecording?.screenRecorder) {
      this.currentRecording.screenRecorder.pause();
    }
    if (this.currentRecording?.webcamRecorder) {
      this.currentRecording.webcamRecorder.pause();
    }
    console.log('⏸️ Separate recording paused');
  }

  resumeRecording(): void {
    if (this.currentRecording?.screenRecorder) {
      this.currentRecording.screenRecorder.resume();
    }
    if (this.currentRecording?.webcamRecorder) {
      this.currentRecording.webcamRecorder.resume();
    }
    console.log('▶️ Separate recording resumed');
  }

  isRecording(): boolean {
    return this.currentRecording !== null;
  }

  getSupportedMimeTypes(): string[] {
    const types = [
      'video/webm;codecs=h264,opus',
      'video/mp4;codecs=h264,aac',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4'
    ];
    
    return types.filter(type => MediaRecorder.isTypeSupported(type));
  }
}