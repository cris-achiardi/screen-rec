import { EventEmitter } from 'events';
import { VideoProcessor, ProcessingArea, ProcessingOptions } from './VideoProcessor';

export interface QueuedJob {
  id: string;
  fileName: string;
  inputBlob: Blob;
  area: ProcessingArea;
  options: ProcessingOptions;
  priority: 'high' | 'normal' | 'low';
  addedAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface QueueStats {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  totalJobs: number;
}

/**
 * ProcessingQueue - Manages concurrent video processing jobs
 * 
 * Features:
 * - Queue management with priority levels
 * - Concurrent processing with configurable limits
 * - Progress tracking and notifications
 * - Automatic cleanup and retry logic
 */
export class ProcessingQueue extends EventEmitter {
  private static instance: ProcessingQueue;
  private queue: QueuedJob[] = [];
  private processing = new Map<string, QueuedJob>();
  private completed = new Map<string, QueuedJob>();
  private videoProcessor: VideoProcessor;
  private maxConcurrent = 2; // Process up to 2 videos simultaneously
  private isProcessing = false;
  private jobIdMapping = new Map<string, string>(); // Maps VideoProcessor job ID to ProcessingQueue job ID

  private constructor() {
    super();
    this.videoProcessor = VideoProcessor.getInstance();
    this.setupVideoProcessorListeners();
    console.log('📋 ProcessingQueue initialized with max concurrent jobs:', this.maxConcurrent);
  }

  public static getInstance(): ProcessingQueue {
    if (!ProcessingQueue.instance) {
      ProcessingQueue.instance = new ProcessingQueue();
    }
    return ProcessingQueue.instance;
  }

  /**
   * Setup listeners for VideoProcessor events
   */
  private setupVideoProcessorListeners(): void {
    this.videoProcessor.on('job-started', (jobId: string) => {
      const job = this.processing.get(jobId);
      if (job) {
        job.startedAt = Date.now();
        console.log(`▶️ Processing started for job: ${job.fileName}`);
        this.emit('job-started', jobId, job);
      }
    });

    this.videoProcessor.on('progress', (jobId: string, progress: number) => {
      const job = this.processing.get(jobId);
      if (job) {
        console.log(`📊 Progress for ${job.fileName}: ${progress}%`);
        this.emit('progress', jobId, progress, job);
      }
    });

    this.videoProcessor.on('job-completed', (videoProcessorJobId: string, outputBlob: Blob) => {
      console.log(`📋 ProcessingQueue received job-completed for: ${videoProcessorJobId}`);
      
      // Get the ProcessingQueue job ID from the mapping
      const queueJobId = this.jobIdMapping.get(videoProcessorJobId);
      console.log(`🔗 Mapping VideoProcessor ID ${videoProcessorJobId} to Queue ID ${queueJobId}`);
      
      if (!queueJobId) {
        console.error(`❌ No mapping found for VideoProcessor job ID: ${videoProcessorJobId}`);
        return;
      }
      
      const job = this.processing.get(queueJobId);
      if (job) {
        job.completedAt = Date.now();
        this.processing.delete(queueJobId);
        this.completed.set(queueJobId, job);
        
        // Clean up the mapping
        this.jobIdMapping.delete(videoProcessorJobId);
        
        const processingTime = job.completedAt - (job.startedAt || job.addedAt);
        console.log(`✅ Processing completed for ${job.fileName} in ${processingTime}ms`);
        
        this.emit('job-completed', queueJobId, outputBlob, job);
        this.processNext(); // Start next job in queue
      } else {
        console.error(`❌ Job not found in processing map: ${queueJobId}`);
      }
    });

    this.videoProcessor.on('job-failed', (videoProcessorJobId: string, error: Error) => {
      const queueJobId = this.jobIdMapping.get(videoProcessorJobId);
      if (queueJobId) {
        const job = this.processing.get(queueJobId);
        if (job) {
          this.processing.delete(queueJobId);
          this.jobIdMapping.delete(videoProcessorJobId);
          console.error(`❌ Processing failed for ${job.fileName}:`, error.message);
          this.emit('job-failed', queueJobId, error, job);
          this.processNext(); // Continue with next job
        }
      }
    });

    this.videoProcessor.on('job-cancelled', (videoProcessorJobId: string) => {
      const queueJobId = this.jobIdMapping.get(videoProcessorJobId);
      if (queueJobId) {
        const job = this.processing.get(queueJobId);
        if (job) {
          this.processing.delete(queueJobId);
          this.jobIdMapping.delete(videoProcessorJobId);
          console.log(`🛑 Processing cancelled for ${job.fileName}`);
          this.emit('job-cancelled', queueJobId, job);
          this.processNext();
        }
      }
    });
  }

  /**
   * Add job to processing queue
   */
  async add(
    fileName: string,
    inputBlob: Blob,
    area: ProcessingArea,
    options: ProcessingOptions = { method: 'canvas', preserveAudio: true },
    priority: 'high' | 'normal' | 'low' = 'normal'
  ): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: QueuedJob = {
      id: jobId,
      fileName,
      inputBlob,
      area,
      options,
      priority,
      addedAt: Date.now()
    };

    // Insert job based on priority
    this.insertByPriority(job);
    
    console.log(`➕ Added job to queue: ${fileName} (Priority: ${priority}, Queue length: ${this.queue.length})`);
    this.emit('job-added', jobId, job);

    // Start processing if not already running
    this.startProcessing();
    
    return jobId;
  }

  /**
   * Insert job into queue based on priority
   */
  private insertByPriority(job: QueuedJob): void {
    const priorityOrder = { 'high': 0, 'normal': 1, 'low': 2 };
    
    let insertIndex = this.queue.length;
    for (let i = 0; i < this.queue.length; i++) {
      if (priorityOrder[job.priority] < priorityOrder[this.queue[i].priority]) {
        insertIndex = i;
        break;
      }
    }
    
    this.queue.splice(insertIndex, 0, job);
  }

  /**
   * Start processing queue
   */
  private startProcessing(): void {
    if (this.isProcessing) return;
    
    this.isProcessing = true;
    console.log('🚀 Starting queue processing');
    this.processNext();
  }

  /**
   * Process next job in queue
   */
  private async processNext(): Promise<void> {
    // Check if we can start more jobs
    if (this.processing.size >= this.maxConcurrent) {
      console.log(`⏳ Max concurrent jobs reached (${this.maxConcurrent}), waiting...`);
      return;
    }

    // Get next job from queue
    const job = this.queue.shift();
    if (!job) {
      if (this.processing.size === 0) {
        this.isProcessing = false;
        console.log('✅ Queue processing completed - no more jobs');
        this.emit('queue-empty');
      }
      return;
    }

    // Move job to processing
    this.processing.set(job.id, job);
    console.log(`🎬 Starting processing for: ${job.fileName}`);

    try {
      // Start video processing (this is async and will emit events)
      const videoProcessorJobId = await this.videoProcessor.cropVideo(
        job.inputBlob,
        job.area,
        job.fileName, // outputPath
        job.options
      );
      
      // Create mapping between VideoProcessor job ID and ProcessingQueue job ID
      this.jobIdMapping.set(videoProcessorJobId, job.id);
      console.log(`🔗 Created job mapping: ${videoProcessorJobId} → ${job.id}`);
      
      // Try to start next job if we have capacity
      if (this.queue.length > 0 && this.processing.size < this.maxConcurrent) {
        setTimeout(() => this.processNext(), 100); // Small delay to prevent overwhelming
      }
      
    } catch (error) {
      console.error(`❌ Failed to start processing for ${job.fileName}:`, error);
      this.processing.delete(job.id);
      this.emit('job-failed', job.id, error, job);
      this.processNext(); // Continue with next job
    }
  }

  /**
   * Cancel job by ID
   */
  public cancelJob(jobId: string): boolean {
    // Try to cancel from queue first
    const queueIndex = this.queue.findIndex(job => job.id === jobId);
    if (queueIndex !== -1) {
      const job = this.queue.splice(queueIndex, 1)[0];
      console.log(`🛑 Cancelled queued job: ${job.fileName}`);
      this.emit('job-cancelled', jobId, job);
      return true;
    }

    // Try to cancel from processing
    if (this.processing.has(jobId)) {
      return this.videoProcessor.cancelJob(jobId);
    }

    console.warn(`⚠️ Job ${jobId} not found for cancellation`);
    return false;
  }

  /**
   * Get queue statistics
   */
  public getStats(): QueueStats {
    return {
      pending: this.queue.length,
      processing: this.processing.size,
      completed: this.completed.size,
      failed: 0, // We don't track failed jobs separately yet
      totalJobs: this.queue.length + this.processing.size + this.completed.size
    };
  }

  /**
   * Get job details by ID
   */
  public getJob(jobId: string): QueuedJob | null {
    // Check queue
    const queuedJob = this.queue.find(job => job.id === jobId);
    if (queuedJob) return queuedJob;

    // Check processing
    const processingJob = this.processing.get(jobId);
    if (processingJob) return processingJob;

    // Check completed
    const completedJob = this.completed.get(jobId);
    if (completedJob) return completedJob;

    return null;
  }

  /**
   * Get all jobs with status
   */
  public getAllJobs(): { status: string; job: QueuedJob }[] {
    const jobs: { status: string; job: QueuedJob }[] = [];
    
    this.queue.forEach(job => jobs.push({ status: 'queued', job }));
    this.processing.forEach(job => jobs.push({ status: 'processing', job }));
    this.completed.forEach(job => jobs.push({ status: 'completed', job }));
    
    return jobs.sort((a, b) => b.job.addedAt - a.job.addedAt);
  }

  /**
   * Clean up old completed jobs
   */
  public cleanup(maxAge = 3600000): void { // 1 hour default
    const cutoff = Date.now() - maxAge;
    const toDelete: string[] = [];

    this.completed.forEach((job, id) => {
      if (job.completedAt && job.completedAt < cutoff) {
        toDelete.push(id);
      }
    });

    toDelete.forEach(id => this.completed.delete(id));
    
    if (toDelete.length > 0) {
      console.log(`🧹 Cleaned up ${toDelete.length} old completed jobs`);
    }

    // Also cleanup VideoProcessor
    this.videoProcessor.cleanup();
  }

  /**
   * Set maximum concurrent jobs
   */
  public setMaxConcurrent(max: number): void {
    this.maxConcurrent = Math.max(1, Math.min(max, 4)); // Limit between 1-4
    console.log(`⚙️ Max concurrent jobs set to: ${this.maxConcurrent}`);
    
    // Start more jobs if we now have capacity
    if (this.queue.length > 0 && this.processing.size < this.maxConcurrent) {
      this.processNext();
    }
  }

  /**
   * Generate unique job ID
   */
  private generateJobId(): string {
    return `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}