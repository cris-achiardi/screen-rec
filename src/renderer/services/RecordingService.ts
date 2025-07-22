import { RecordingConfig } from '../types';

export interface RecordingOptions {
  mimeType?: string;
  videoBitsPerSecond?: number;
  audioBitsPerSecond?: number;
}

export class RecordingService {
  private static instance: RecordingService;
  private mediaRecorder?: MediaRecorder;
  private recordedChunks: Blob[] = [];
  private isRecording = false;
  private isPaused = false;
  
  public static getInstance(): RecordingService {
    if (!RecordingService.instance) {
      RecordingService.instance = new RecordingService();
    }
    return RecordingService.instance;
  }
  
  private getBestMimeType(): string {
    // Prioritize hardware-accelerated codecs for better performance
    const types = [
      // H.264 first - most likely to have hardware acceleration
      'video/webm;codecs=h264,opus',
      'video/mp4;codecs=h264,aac',
      // VP9 second - good compression, some hardware support
      'video/webm;codecs=vp9,opus',
      // VP8 fallback - widely supported but CPU-intensive
      'video/webm;codecs=vp8,opus',
      // Basic fallbacks
      'video/webm',
      'video/mp4'
    ];
    
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        console.log('Selected MIME type for optimal performance:', type);
        return type;
      }
    }
    
    console.warn('No supported MIME type found, using default');
    return '';
  }
  
  private getRecordingOptions(config: RecordingConfig): RecordingOptions {
    const options: RecordingOptions = {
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
    
    options.audioBitsPerSecond = 128000; // 128 kbps
    
    return options;
  }
  
  async startRecording(stream: MediaStream, config: RecordingConfig): Promise<void> {
    if (this.isRecording) {
      throw new Error('Recording is already in progress');
    }
    
    try {
      this.recordedChunks = [];
      const options = this.getRecordingOptions(config);
      
      this.mediaRecorder = new MediaRecorder(stream, options);
      
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
          console.log('Recorded chunk:', event.data.size, 'bytes');
        }
      };
      
      this.mediaRecorder.onstart = () => {
        console.log('Recording started');
        this.isRecording = true;
        this.isPaused = false;
      };
      
      this.mediaRecorder.onpause = () => {
        console.log('Recording paused');
        this.isPaused = true;
      };
      
      this.mediaRecorder.onresume = () => {
        console.log('Recording resumed');
        this.isPaused = false;
      };
      
      this.mediaRecorder.onstop = () => {
        console.log('Recording stopped');
        this.isRecording = false;
        this.isPaused = false;
      };
      
      this.mediaRecorder.onerror = (event) => {
        console.error('Recording error:', event);
        this.isRecording = false;
        this.isPaused = false;
      };
      
      // Start recording with chunks every 1 second for better reliability
      this.mediaRecorder.start(1000);
      
    } catch (error) {
      console.error('Error starting recording:', error);
      throw new Error(`Failed to start recording: ${error.message}`);
    }
  }
  
  pauseRecording(): void {
    if (!this.mediaRecorder || !this.isRecording) {
      throw new Error('No active recording to pause');
    }
    
    if (this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
    }
  }
  
  resumeRecording(): void {
    if (!this.mediaRecorder || !this.isRecording) {
      throw new Error('No active recording to resume');
    }
    
    if (this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
    }
  }
  
  async stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || !this.isRecording) {
        reject(new Error('No active recording to stop'));
        return;
      }
      
      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || 'video/webm';
        const blob = new Blob(this.recordedChunks, { type: mimeType });
        
        console.log('Recording completed:', {
          size: blob.size,
          type: blob.type,
          chunks: this.recordedChunks.length
        });
        
        this.recordedChunks = [];
        this.isRecording = false;
        this.isPaused = false;
        
        resolve(blob);
      };
      
      this.mediaRecorder.onerror = (event) => {
        console.error('Error stopping recording:', event);
        reject(new Error('Failed to stop recording'));
      };
      
      if (this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
    });
  }
  
  getRecordingState(): { isRecording: boolean; isPaused: boolean } {
    return {
      isRecording: this.isRecording,
      isPaused: this.isPaused
    };
  }
  
  getSupportedMimeTypes(): string[] {
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=h264,opus',
      'video/webm',
      'video/mp4',
      'video/mp4;codecs=h264',
      'video/mp4;codecs=avc1'
    ];
    
    return types.filter(type => MediaRecorder.isTypeSupported(type));
  }
  
  getEstimatedFileSize(durationMs: number, config: RecordingConfig): number {
    const options = this.getRecordingOptions(config);
    const totalBitrate = (options.videoBitsPerSecond || 0) + (options.audioBitsPerSecond || 0);
    
    // Convert to bytes per second, then multiply by duration in seconds
    return (totalBitrate / 8) * (durationMs / 1000);
  }
}