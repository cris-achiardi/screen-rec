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
    options: ProcessingOptions = { method: 'ffmpeg', preserveAudio: true }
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
    if (options.method === 'ffmpeg') {
      this.processWithFFmpeg(job, options);
    } else if (options.method === 'canvas') {
      this.processWithCanvas(job, options);
    } else {
      throw new Error(`Unsupported processing method: ${options.method}`);
    }

    return jobId;
  }

  /**
   * Canvas-based video processing (immediate cropping method)
   * 
   * ⚡ PERFORMANCE FOCUS: This crops the recording immediately after stopping
   * to eliminate real-time cropping bottleneck while still providing cropped output
   */
  private async processWithCanvas(job: ProcessingJob, options: ProcessingOptions): Promise<void> {
    try {
      job.status = 'processing';
      this.emit('job-started', job.id);
      this.updateProgress(job.id, 10);

      console.log(`🎨 Processing video with Canvas method for job ${job.id}`);
      console.log(`📐 Crop area: ${job.area.width}×${job.area.height} at (${job.area.x}, ${job.area.y})`);
      
      // ⚡ PHASE 3 OPTIMIZATION: Process blob directly without file I/O
      // This eliminates the need for file reading APIs and processes immediately
      
      // Create video element from blob
      const video = document.createElement('video');
      const videoUrl = URL.createObjectURL(job.inputBlob);
      video.src = videoUrl;
      video.muted = true;
      video.playsInline = true;
      
      // Wait for video metadata with longer timeout for large files
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = reject;
        setTimeout(() => reject(new Error('Video load timeout')), 15000); // Increased timeout
      });

      this.updateProgress(job.id, 25);
      console.log(`📹 Video loaded: ${video.videoWidth}×${video.videoHeight}, duration: ${video.duration}s`);
      
      // Validate video properties
      if (!isFinite(video.duration) || video.duration <= 0) {
        console.warn(`⚠️ Invalid video duration: ${video.duration}s - using frame counting method`);
      }
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        throw new Error(`Invalid video dimensions: ${video.videoWidth}×${video.videoHeight}`);
      }

      // Create MediaRecorder to re-encode the cropped video
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      
      // Set canvas dimensions to crop area
      canvas.width = job.area.width;
      canvas.height = job.area.height;

      console.log(`🎨 Canvas setup: ${canvas.width}×${canvas.height} for cropping`);
      this.updateProgress(job.id, 40);

      // Create a MediaRecorder to capture the cropped video
      const canvasStream = canvas.captureStream(30); // 30fps
      
      // Choose the best available codec for compatibility
      let mimeType = 'video/webm'; // Fallback
      
      if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=h264')) {
        mimeType = 'video/webm;codecs=h264';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
        mimeType = 'video/webm;codecs=vp9';
      }
      
      console.log(`🎥 Using output format: ${mimeType}`);
      
      // TODO: Audio preservation for cropped videos
      // Current limitation: Canvas-based cropping loses audio tracks
      // Future solution: Use FFmpeg or WebCodecs API for proper video processing
      console.warn('⚠️ Canvas cropping method currently loses audio - will be fixed with FFmpeg integration');
      
      const mediaRecorder = new MediaRecorder(canvasStream, {
        mimeType,
        videoBitsPerSecond: 5000000 // 5 Mbps for better compatibility
      });

      const chunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      // Start recording the cropped canvas
      mediaRecorder.start();
      this.updateProgress(job.id, 50);

      // Play video and draw cropped frames
      let frameCount = 0;
      const isValidDuration = isFinite(video.duration) && video.duration > 0;
      const totalFrames = isValidDuration ? Math.ceil(video.duration * 30) : 1000; // Fallback estimate
      
      const drawFrame = () => {
        if (video.ended || video.paused) {
          mediaRecorder.stop();
          return;
        }

        // Draw cropped frame
        ctx.drawImage(
          video,
          job.area.x, job.area.y, job.area.width, job.area.height, // Source crop
          0, 0, canvas.width, canvas.height // Destination
        );

        frameCount++;
        const progress = 50 + (frameCount / totalFrames) * 40; // 50-90% progress
        
        // Only log at milestone percentages to reduce log spam
        const currentProgress = Math.min(90, progress);
        const milestones = [75, 90];
        const lastProgress = job.progress;
        
        for (const milestone of milestones) {
          if (lastProgress < milestone && currentProgress >= milestone) {
            this.updateProgress(job.id, milestone);
            break;
          }
        }

        // Continue to next frame
        requestAnimationFrame(drawFrame);
      };

      // Start video playback and frame drawing
      video.play();
      drawFrame();

      // Wait for recording to complete
      const croppedBlob = await new Promise<Blob>((resolve, reject) => {
        mediaRecorder.onstop = () => {
          const finalBlob = new Blob(chunks, { type: mimeType });
          console.log(`🎥 Created cropped video blob: ${mimeType}, ${(finalBlob.size / 1024 / 1024).toFixed(1)}MB`);
          resolve(finalBlob);
        };
        
        mediaRecorder.onerror = reject;
        
        // Timeout after video duration + buffer (max 5 minutes for safety)
        const timeoutMs = Math.min((video.duration + 5) * 1000, 5 * 60 * 1000);
        const isValidDuration = isFinite(video.duration) && video.duration > 0;
        const finalTimeout = isValidDuration ? timeoutMs : 60 * 1000; // 1 minute fallback
        
        console.log(`⏱️ Setting timeout: ${finalTimeout}ms (duration: ${video.duration}s, valid: ${isValidDuration})`);
        setTimeout(() => {
          reject(new Error('Recording timeout'));
        }, finalTimeout);
      });

      this.updateProgress(job.id, 95);

      // Clean up
      URL.revokeObjectURL(videoUrl);
      canvasStream.getTracks().forEach(track => track.stop());

      this.updateProgress(job.id, 100);
      job.status = 'completed';
      
      console.log(`✅ Canvas processing completed for job ${job.id}:`, {
        originalSize: `${(job.inputBlob.size / 1024 / 1024).toFixed(1)}MB`,
        croppedSize: `${(croppedBlob.size / 1024 / 1024).toFixed(1)}MB`,
        frames: frameCount
      });
      
      console.log(`🎬 VideoProcessor emitting job-completed for: ${job.id}`);
      this.emit('job-completed', job.id, croppedBlob);

    } catch (error) {
      console.error(`❌ Canvas processing failed for job ${job.id}:`, error);
      job.status = 'failed';
      job.error = error.message;
      this.emit('job-failed', job.id, error);
    }
  }

  /**
   * FFmpeg-based video processing via main process IPC
   */
  private async processWithFFmpeg(job: ProcessingJob, options: ProcessingOptions): Promise<void> {
    try {
      job.status = 'processing';
      this.emit('job-started', job.id);
      this.updateProgress(job.id, 10);

      console.log(`🎬 FFmpeg processing for job ${job.id} via main process`);
      console.log(`📐 Crop area: ${job.area.width}×${job.area.height} at (${job.area.x}, ${job.area.y})`);

      // Convert blob to array buffer for IPC transfer
      const arrayBuffer = await job.inputBlob.arrayBuffer();
      
      // Call main process FFmpeg handler via IPC
      const result = await window.electronAPI.processVideoWithFFmpeg({
        jobId: job.id,
        videoData: arrayBuffer,
        // Fractional display scaling gives fractional pixels; the main process only takes integers
        area: {
          x: Math.round(job.area.x),
          y: Math.round(job.area.y),
          width: Math.round(job.area.width),
          height: Math.round(job.area.height)
        },
        options: options
      });

      console.log('🔍 FFmpeg IPC result:', { success: result.success, hasData: !!result.processedData, error: result.error });

      if (result.success && result.processedData) {
        // Convert processed data back to blob
        const outputBlob = new Blob([result.processedData], { type: 'video/mp4' });
        
        console.log(`✅ FFmpeg processing completed for job ${job.id}: originalSize: ${(job.inputBlob.size / 1024 / 1024).toFixed(1)}MB, croppedSize: ${(outputBlob.size / 1024 / 1024).toFixed(1)}MB`);
        
        this.updateProgress(job.id, 100);
        job.status = 'completed';
        
        this.emit('job-completed', job.id, outputBlob);
      } else {
        const errorMessage = result.error || 'FFmpeg processing failed - no processed data returned';
        console.error('❌ FFmpeg processing failed:', errorMessage);
        throw new Error(errorMessage);
      }
      
    } catch (error) {
      console.error(`❌ FFmpeg processing failed for job ${job.id}:`, error);
      console.log('🔄 Falling back to Canvas processing to ensure video is cropped...');
      
      // Fallback to Canvas processing if FFmpeg fails
      try {
        await this.processWithCanvas(job, { ...options, method: 'canvas' });
      } catch (canvasError) {
        console.error(`❌ Canvas fallback also failed for job ${job.id}:`, canvasError);
        job.status = 'failed';
        job.error = `FFmpeg failed: ${error instanceof Error ? error.message : 'Unknown FFmpeg error'}. Canvas fallback failed: ${canvasError instanceof Error ? canvasError.message : 'Unknown Canvas error'}`;
        this.emit('job-failed', job.id, job.error);
      }
    }
  }

  /**
   * Update job progress and emit events
   */
  private updateProgress(jobId: string, progress: number): void {
    const job = this.processingJobs.get(jobId);
    if (job) {
      job.progress = progress;
      
      // Only log at milestone percentages: 25%, 50%, 75%, 90%, 100%
      const milestones = [25, 50, 75, 90, 100];
      if (milestones.includes(Math.round(progress))) {
        console.log(`📊 Job ${jobId} progress: ${progress}%`);
      }
      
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