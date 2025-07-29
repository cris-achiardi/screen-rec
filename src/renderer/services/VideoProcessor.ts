import { EventEmitter } from 'events';

export interface ProcessingArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProcessingJob {
  id: string;
  inputBlob: Blob;
  area: ProcessingArea;
  outputPath: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  startTime: number;
  error?: string;
}

export interface ProcessingOptions {
  method: 'canvas' | 'ffmpeg';
  quality?: 'high' | 'medium' | 'low';
  preserveAudio?: boolean;
}

/**
 * VideoProcessor Service - Handles background video cropping
 * 
 * This service eliminates the real-time cropping performance bottleneck by:
 * 1. Recording full screen (30% CPU usage)
 * 2. Cropping video in background after recording stops
 * 3. Providing progress updates and completion notifications
 */
export class VideoProcessor extends EventEmitter {
  private static instance: VideoProcessor;
  private processingJobs = new Map<string, ProcessingJob>();
  private worker: Worker | null = null;

  private constructor() {
    super();
    this.initializeWorker();
  }

  public static getInstance(): VideoProcessor {
    if (!VideoProcessor.instance) {
      VideoProcessor.instance = new VideoProcessor();
    }
    return VideoProcessor.instance;
  }

  /**
   * Initialize web worker for CPU-intensive video processing
   */
  private initializeWorker(): void {
    try {
      // Worker will be created when we implement the worker file
      console.log('🎬 VideoProcessor initialized - worker support pending');
    } catch (error) {
      console.warn('⚠️ Web Worker not available, falling back to main thread processing');
    }
  }

  /**
   * Start background video cropping job
   */
  async cropVideo(
    inputBlob: Blob, 
    area: ProcessingArea, 
    outputPath: string,
    options: ProcessingOptions = { method: 'canvas', preserveAudio: true }
  ): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: ProcessingJob = {
      id: jobId,
      inputBlob,
      area,
      outputPath,
      status: 'pending',
      progress: 0,
      startTime: Date.now(),
    };

    this.processingJobs.set(jobId, job);
    console.log(`🎬 Starting video crop job ${jobId}:`, {
      area: `${area.width}×${area.height} at (${area.x}, ${area.y})`,
      method: options.method,
      inputSize: `${(inputBlob.size / 1024 / 1024).toFixed(1)}MB`
    });

    // Start processing based on selected method
    if (options.method === 'canvas') {
      this.processWithCanvas(job, options);
    } else {
      this.processWithFFmpeg(job, options);
    }

    return jobId;
  }

  /**
   * Canvas-based video processing (fallback method)
   */
  private async processWithCanvas(job: ProcessingJob, options: ProcessingOptions): Promise<void> {
    try {
      job.status = 'processing';
      this.emit('job-started', job.id);
      this.updateProgress(job.id, 10);

      console.log(`🎨 Processing video with Canvas method for job ${job.id}`);
      
      // Create video element from blob
      const video = document.createElement('video');
      const videoUrl = URL.createObjectURL(job.inputBlob);
      video.src = videoUrl;
      video.muted = true;
      
      // Wait for video metadata
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = reject;
        setTimeout(() => reject(new Error('Video load timeout')), 10000);
      });

      this.updateProgress(job.id, 25);

      // Create canvas for cropping
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      
      // Set canvas dimensions to crop area
      canvas.width = job.area.width;
      canvas.height = job.area.height;

      console.log(`🎨 Canvas setup: ${canvas.width}×${canvas.height} for cropping`);
      this.updateProgress(job.id, 40);

      // For now, create a single frame crop (we'll enhance this for full video later)
      video.currentTime = 0;
      await new Promise(resolve => {
        video.onseeked = resolve;
      });

      // Draw cropped frame
      ctx.drawImage(
        video,
        job.area.x, job.area.y, job.area.width, job.area.height, // Source crop
        0, 0, canvas.width, canvas.height // Destination
      );

      this.updateProgress(job.id, 70);

      // Convert canvas to blob (this is a simplified version - full video processing will come later)
      const croppedBlob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => {
          resolve(blob!);
        }, 'image/png');
      });

      this.updateProgress(job.id, 90);

      // Clean up
      URL.revokeObjectURL(videoUrl);

      this.updateProgress(job.id, 100);
      job.status = 'completed';
      
      console.log(`✅ Canvas processing completed for job ${job.id}`);
      this.emit('job-completed', job.id, croppedBlob);

    } catch (error) {
      console.error(`❌ Canvas processing failed for job ${job.id}:`, error);
      job.status = 'failed';
      job.error = error.message;
      this.emit('job-failed', job.id, error);
    }
  }

  /**
   * FFmpeg-based video processing (preferred method)
   * TODO: Implement FFmpeg integration
   */
  private async processWithFFmpeg(job: ProcessingJob, options: ProcessingOptions): Promise<void> {
    console.log(`🎬 FFmpeg processing for job ${job.id} - not yet implemented`);
    console.log('🔄 Falling back to Canvas method');
    
    // For now, fallback to canvas processing
    await this.processWithCanvas(job, options);
  }

  /**
   * Update job progress and emit events
   */
  private updateProgress(jobId: string, progress: number): void {
    const job = this.processingJobs.get(jobId);
    if (job) {
      job.progress = progress;
      console.log(`📊 Job ${jobId} progress: ${progress}%`);
      this.emit('progress', jobId, progress);
    }
  }

  /**
   * Get job status
   */
  public getJobStatus(jobId: string): ProcessingJob | null {
    return this.processingJobs.get(jobId) || null;
  }

  /**
   * Cancel processing job
   */
  public cancelJob(jobId: string): boolean {
    const job = this.processingJobs.get(jobId);
    if (job && job.status === 'processing') {
      job.status = 'failed';
      job.error = 'Cancelled by user';
      this.emit('job-cancelled', jobId);
      console.log(`🛑 Job ${jobId} cancelled`);
      return true;
    }
    return false;
  }

  /**
   * Clean up completed jobs
   */
  public cleanup(): void {
    const completedJobs = Array.from(this.processingJobs.entries())
      .filter(([_, job]) => ['completed', 'failed'].includes(job.status));
    
    completedJobs.forEach(([jobId]) => {
      this.processingJobs.delete(jobId);
    });

    console.log(`🧹 Cleaned up ${completedJobs.length} completed jobs`);
  }

  /**
   * Generate unique job ID
   */
  private generateJobId(): string {
    return `crop_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get processing statistics
   */
  public getStats(): { active: number; completed: number; failed: number } {
    const jobs = Array.from(this.processingJobs.values());
    return {
      active: jobs.filter(j => j.status === 'processing').length,
      completed: jobs.filter(j => j.status === 'completed').length,
      failed: jobs.filter(j => j.status === 'failed').length
    };
  }
}