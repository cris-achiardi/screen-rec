import { EventEmitter } from 'events';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { assertCropArea, assertSafeJobId } from '../security';

export interface ProcessingArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProcessingOptions {
  method: 'canvas' | 'ffmpeg';
  quality?: 'high' | 'medium' | 'low';
  preserveAudio?: boolean;
}

export interface FFmpegProcessingRequest {
  jobId: string;
  videoData: ArrayBuffer;
  area: ProcessingArea;
  options: ProcessingOptions;
}

export interface FFmpegProcessingResult {
  success: boolean;
  processedData?: ArrayBuffer;
  error?: string;
}

/**
 * FFmpegProcessor - Main process service for video processing
 * Handles FFmpeg operations that require Node.js APIs
 */
export class FFmpegProcessor extends EventEmitter {
  private static instance: FFmpegProcessor;

  private constructor() {
    super();
    this.initializeFFmpeg();
  }

  public static getInstance(): FFmpegProcessor {
    if (!FFmpegProcessor.instance) {
      FFmpegProcessor.instance = new FFmpegProcessor();
    }
    return FFmpegProcessor.instance;
  }

  private initializeFFmpeg(): void {
    try {
      // Set FFmpeg binary path
      if (ffmpegStatic) {
        console.log('🔍 FFmpeg static path from package:', ffmpegStatic);
        
        // Check if the path exists and fix it if needed
        const fs = require('fs');
        if (fs.existsSync(ffmpegStatic)) {
          ffmpeg.setFfmpegPath(ffmpegStatic);
          console.log('✅ FFmpeg binary path set in main process:', ffmpegStatic);
        } else {
          // Try to find FFmpeg in node_modules
          const path = require('path');
          const possiblePaths = [
            path.join(__dirname, '../../node_modules/ffmpeg-static/ffmpeg'),
            path.join(process.cwd(), 'node_modules/ffmpeg-static/ffmpeg'),
            ffmpegStatic // fallback to original
          ];
          
          let foundPath = null;
          for (const testPath of possiblePaths) {
            if (fs.existsSync(testPath)) {
              foundPath = testPath;
              break;
            }
          }
          
          if (foundPath) {
            ffmpeg.setFfmpegPath(foundPath);
            console.log('✅ FFmpeg binary found and set:', foundPath);
          } else {
            console.error('❌ FFmpeg binary not found at any expected location');
            console.log('🔍 Tried paths:', possiblePaths);
            throw new Error('FFmpeg binary not found');
          }
        }
      } else {
        console.warn('⚠️ FFmpeg static binary not found, falling back to system FFmpeg');
      }
    } catch (error) {
      console.error('❌ Failed to initialize FFmpeg in main process:', error);
    }
  }

  /**
   * Process video with FFmpeg cropping and audio preservation
   */
  async processVideo(request: FFmpegProcessingRequest): Promise<FFmpegProcessingResult> {
    const { jobId, videoData, area, options } = request;
    assertSafeJobId(jobId);
    assertCropArea(area);
    
    // Create temporary file paths
    const tempDir = tmpdir();
    const tempInputPath = join(tempDir, `input_${jobId}.mp4`);
    const tempOutputPath = join(tempDir, `output_${jobId}.mp4`);

    try {
      console.log(`🎬 Main process FFmpeg processing for job ${jobId}`);
      console.log(`📐 Crop area: ${area.width}×${area.height} at (${area.x}, ${area.y})`);

      // Write input video data to temporary file
      const buffer = Buffer.from(videoData);
      await fs.writeFile(tempInputPath, buffer);
      console.log(`📁 Temporary input file created: ${tempInputPath}`);

      // Try to analyze input video for audio tracks (optional - proceed if fails)
      console.log('🔍 Attempting to analyze input video for audio tracks...');
      let audioStreams: any[] = [];
      let videoStreams: any[] = [];
      
      try {
        const inputInfo = await new Promise<any>((resolve, reject) => {
          ffmpeg.ffprobe(tempInputPath, (err: any, data: any) => {
            if (err) {
              reject(err);
            } else {
              resolve(data);
            }
          });
        });

        // Check for audio streams
        audioStreams = inputInfo.streams?.filter((stream: any) => stream.codec_type === 'audio') || [];
        videoStreams = inputInfo.streams?.filter((stream: any) => stream.codec_type === 'video') || [];
        
        console.log(`📊 Input analysis: ${videoStreams.length} video stream(s), ${audioStreams.length} audio stream(s)`);
        
        if (audioStreams.length > 0) {
          console.log('🎵 Audio streams found:');
          audioStreams.forEach((stream: any, index: number) => {
            console.log(`  Stream ${index}: ${stream.codec_name}, ${stream.channels} channels, ${stream.sample_rate}Hz`);
          });
        } else {
          console.warn('⚠️ No audio streams found in input video');
        }
      } catch (probeError) {
        console.warn('⚠️ Could not analyze input video with ffprobe:', probeError);
        console.log('🔄 Proceeding with FFmpeg processing assuming audio tracks exist...');
        // Assume audio exists and let FFmpeg handle it
        audioStreams = [{ assumed: true }]; // Dummy entry to enable audio processing
      }

      // Process video with FFmpeg
      await new Promise<void>((resolve, reject) => {
        const ffmpegCommand = ffmpeg(tempInputPath)
          .videoFilters(`crop=${area.width}:${area.height}:${area.x}:${area.y}`)
          .videoCodec('libx264') // Use H.264 for compatibility
          .format('mp4');

        // Only add audio codec if audio streams exist
        if (audioStreams.length > 0) {
          ffmpegCommand.audioCodec('copy'); // Copy audio without re-encoding
          console.log('🎵 Audio codec: copy (preserving original audio)');
        } else {
          console.log('🔇 No audio streams to process');
        }

        ffmpegCommand
          .on('start', (commandLine: string) => {
            console.log('🚀 FFmpeg command:', commandLine);
          })
          .on('progress', (progress: any) => {
            if (progress.percent) {
              console.log(`📊 FFmpeg Progress: ${Math.round(progress.percent)}%`);
            }
          })
          .on('end', () => {
            console.log('✅ FFmpeg processing completed in main process');
            resolve();
          })
          .on('error', (error: any) => {
            console.error('❌ FFmpeg error in main process:', error);
            reject(error);
          })
          .save(tempOutputPath);
      });

      // Try to analyze output video to verify audio preservation (optional)
      console.log('🔍 Attempting to analyze output video...');
      try {
        const outputInfo = await new Promise<any>((resolve, reject) => {
          ffmpeg.ffprobe(tempOutputPath, (err: any, data: any) => {
            if (err) {
              reject(err);
            } else {
              resolve(data);
            }
          });
        });

        const outputAudioStreams = outputInfo.streams?.filter((stream: any) => stream.codec_type === 'audio') || [];
        const outputVideoStreams = outputInfo.streams?.filter((stream: any) => stream.codec_type === 'video') || [];
        
        console.log(`📊 Output analysis: ${outputVideoStreams.length} video stream(s), ${outputAudioStreams.length} audio stream(s)`);
        
        if (outputAudioStreams.length > 0) {
          console.log('✅ Audio streams preserved in output:');
          outputAudioStreams.forEach((stream: any, index: number) => {
            console.log(`  Stream ${index}: ${stream.codec_name}, ${stream.channels} channels, ${stream.sample_rate}Hz`);
          });
        } else {
          console.warn('⚠️ No audio streams in output video - audio may have been lost');
        }
      } catch (probeError) {
        console.warn('⚠️ Could not analyze output video with ffprobe:', probeError);
        console.log('📊 Output video created - audio preservation cannot be verified but likely successful');
      }

      // Read processed file back
      const outputBuffer = await fs.readFile(tempOutputPath);
      console.log(`✅ Processed video read: ${(outputBuffer.length / 1024 / 1024).toFixed(1)}MB`);

      // Cleanup temporary files
      try {
        await fs.unlink(tempInputPath);
        await fs.unlink(tempOutputPath);
        console.log('🧹 Temporary files cleaned up');
      } catch (cleanupError) {
        console.warn('⚠️ Failed to cleanup temp files:', cleanupError);
      }

      return {
        success: true,
        processedData: outputBuffer.buffer.slice(outputBuffer.byteOffset, outputBuffer.byteOffset + outputBuffer.byteLength)
      };

    } catch (error) {
      console.error(`❌ FFmpeg processing failed for job ${jobId}:`, error);
      
      // Cleanup on error
      try {
        await fs.unlink(tempInputPath).catch(() => {});
        await fs.unlink(tempOutputPath).catch(() => {});
      } catch (cleanupError) {
        console.warn('⚠️ Failed to cleanup temp files after error:', cleanupError);
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown FFmpeg error'
      };
    }
  }
}