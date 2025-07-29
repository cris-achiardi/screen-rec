import { EventEmitter } from 'events';

export interface TempFile {
  id: string;
  tempPath: string;
  finalPath: string;
  fileName: string;
  createdAt: number;
  size: number;
  status: 'temp' | 'processing' | 'replaced' | 'failed';
  metadata?: RecordingMetadata;
}

export interface RecordingMetadata {
  recordingArea?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  originalDimensions: {
    width: number;
    height: number;
  };
  quality: string;
  format: string;
  processingStatus: 'original' | 'cropped' | 'failed';
  version: string;
}

/**
 * TempFileManager - Handles temporary files and final replacement
 * 
 * Core functionality:
 * - Create temporary files for immediate user feedback
 * - Manage file replacement after background processing
 * - Embed recording metadata for future editor features
 * - Automatic cleanup of abandoned temp files
 */
export class TempFileManager extends EventEmitter {
  private static instance: TempFileManager;
  private tempFiles = new Map<string, TempFile>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {
    super();
    this.startCleanupTimer();
    console.log('📁 TempFileManager initialized');
  }

  public static getInstance(): TempFileManager {
    if (!TempFileManager.instance) {
      TempFileManager.instance = new TempFileManager();
    }
    return TempFileManager.instance;
  }

  /**
   * Create temporary file and save immediately for user feedback
   */
  async createTemp(
    blob: Blob, 
    fileName: string, 
    finalPath: string,
    metadata?: RecordingMetadata
  ): Promise<string> {
    const tempId = this.generateTempId();
    const tempFileName = `${fileName}.temp`;
    
    try {
      console.log(`📁 Creating temp file: ${tempFileName} (${(blob.size / 1024 / 1024).toFixed(1)}MB)`);
      
      // Save temporary file using Electron API
      const tempPath = await this.saveToFile(blob, tempFileName);
      
      const tempFile: TempFile = {
        id: tempId,
        tempPath,
        finalPath,
        fileName,
        createdAt: Date.now(),
        size: blob.size,
        status: 'temp',
        metadata
      };

      this.tempFiles.set(tempId, tempFile);
      
      console.log(`✅ Temp file created: ${tempPath}`);
      this.emit('temp-created', tempId, tempFile);
      
      return tempId;
      
    } catch (error) {
      console.error(`❌ Failed to create temp file for ${fileName}:`, error);
      throw new Error(`Temp file creation failed: ${error.message}`);
    }
  }

  /**
   * Update temp file status to processing
   */
  public setProcessing(tempId: string): boolean {
    const tempFile = this.tempFiles.get(tempId);
    if (tempFile && tempFile.status === 'temp') {
      tempFile.status = 'processing';
      console.log(`🎬 Temp file ${tempFile.fileName} marked as processing`);
      this.emit('processing-started', tempId, tempFile);
      return true;
    }
    return false;
  }

  /**
   * Replace temp file with final processed video
   */
  async replaceWithFinal(tempId: string, finalBlob: Blob): Promise<string> {
    const tempFile = this.tempFiles.get(tempId);
    if (!tempFile) {
      throw new Error(`Temp file ${tempId} not found`);
    }

    try {
      console.log(`🔄 Replacing temp file with final: ${tempFile.fileName}`);
      
      // Save final file
      const finalPath = await this.saveToFile(finalBlob, tempFile.fileName);
      
      // Update metadata to indicate successful processing
      if (tempFile.metadata) {
        tempFile.metadata.processingStatus = 'cropped';
        await this.embedMetadata(finalPath, tempFile.metadata);
      }
      
      // Remove temp file
      await this.deleteFile(tempFile.tempPath);
      
      // Update temp file record
      tempFile.status = 'replaced';
      tempFile.finalPath = finalPath;
      tempFile.size = finalBlob.size;
      
      console.log(`✅ File replacement completed: ${finalPath}`);
      this.emit('file-replaced', tempId, finalPath, tempFile);
      
      // Clean up temp file record after short delay
      setTimeout(() => {
        this.tempFiles.delete(tempId);
        console.log(`🧹 Cleaned up temp file record: ${tempId}`);
      }, 5000);
      
      return finalPath;
      
    } catch (error) {
      console.error(`❌ Failed to replace temp file ${tempId}:`, error);
      tempFile.status = 'failed';
      this.emit('replacement-failed', tempId, error, tempFile);
      throw error;
    }
  }

  /**
   * Provide fallback to uncropped version if processing fails
   */
  async useUncropped(tempId: string): Promise<string> {
    const tempFile = this.tempFiles.get(tempId);
    if (!tempFile) {
      throw new Error(`Temp file ${tempId} not found`);
    }

    try {
      console.log(`🔄 Using uncropped version for: ${tempFile.fileName}`);
      
      // Read temp file content
      const tempBlob = await this.readFile(tempFile.tempPath);
      
      // Save as final file without processing
      const finalPath = await this.saveToFile(tempBlob, tempFile.fileName);
      
      // Update metadata to indicate original version
      if (tempFile.metadata) {
        tempFile.metadata.processingStatus = 'original';
        await this.embedMetadata(finalPath, tempFile.metadata);
      }
      
      // Remove temp file
      await this.deleteFile(tempFile.tempPath);
      
      // Update temp file record
      tempFile.status = 'replaced';
      tempFile.finalPath = finalPath;
      
      console.log(`✅ Uncropped version saved: ${finalPath}`);
      this.emit('uncropped-used', tempId, finalPath, tempFile);
      
      // Clean up temp file record
      setTimeout(() => {
        this.tempFiles.delete(tempId);
      }, 5000);
      
      return finalPath;
      
    } catch (error) {
      console.error(`❌ Failed to use uncropped version for ${tempId}:`, error);
      tempFile.status = 'failed';
      throw error;
    }
  }

  /**
   * Get temp file information
   */
  public getTempFile(tempId: string): TempFile | null {
    return this.tempFiles.get(tempId) || null;
  }

  /**
   * Get all temp files
   */
  public getAllTempFiles(): TempFile[] {
    return Array.from(this.tempFiles.values());
  }

  /**
   * Cancel temp file processing
   */
  public cancelTemp(tempId: string): boolean {
    const tempFile = this.tempFiles.get(tempId);
    if (tempFile) {
      console.log(`🛑 Cancelling temp file: ${tempFile.fileName}`);
      
      // Clean up temp file
      this.deleteFile(tempFile.tempPath).catch(error => {
        console.warn(`⚠️ Failed to delete temp file: ${error.message}`);
      });
      
      this.tempFiles.delete(tempId);
      this.emit('temp-cancelled', tempId, tempFile);
      return true;
    }
    return false;
  }

  /**
   * Start automatic cleanup timer
   */
  private startCleanupTimer(): void {
    // Clean up every 10 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupOldTempFiles();
    }, 10 * 60 * 1000);
  }

  /**
   * Clean up old temporary files
   */
  private cleanupOldTempFiles(): void {
    const maxAge = 2 * 60 * 60 * 1000; // 2 hours
    const cutoff = Date.now() - maxAge;
    const toDelete: string[] = [];

    this.tempFiles.forEach((tempFile, id) => {
      if (tempFile.createdAt < cutoff && ['temp', 'failed'].includes(tempFile.status)) {
        toDelete.push(id);
      }
    });

    toDelete.forEach(async (id) => {
      const tempFile = this.tempFiles.get(id);
      if (tempFile) {
        console.log(`🧹 Cleaning up old temp file: ${tempFile.fileName}`);
        try {
          await this.deleteFile(tempFile.tempPath);
        } catch (error) {
          console.warn(`⚠️ Failed to delete old temp file: ${error.message}`);
        }
        this.tempFiles.delete(id);
      }
    });

    if (toDelete.length > 0) {
      console.log(`🧹 Cleaned up ${toDelete.length} old temp files`);
    }
  }

  /**
   * Embed metadata in video file for future editor features
   */
  private async embedMetadata(filePath: string, metadata: RecordingMetadata): Promise<void> {
    try {
      // For now, we'll store metadata as a separate JSON file
      // In the future, this could be embedded directly in the video file
      const metadataPath = filePath.replace(/\.[^.]+$/, '.screenrec.json');
      const metadataJson = JSON.stringify({
        screenrec: {
          version: metadata.version || '3.0.0',
          ...metadata
        }
      }, null, 2);

      await this.writeTextFile(metadataPath, metadataJson);
      console.log(`📝 Metadata embedded: ${metadataPath}`);
      
    } catch (error) {
      console.warn(`⚠️ Failed to embed metadata: ${error.message}`);
      // Don't throw - metadata is optional
    }
  }

  /**
   * Save blob to file using Electron API
   */
  private async saveToFile(blob: Blob, fileName: string): Promise<string> {
    const buffer = await blob.arrayBuffer();
    
    if (window.electronAPI) {
      return await window.electronAPI.saveFile(buffer, fileName);
    } else {
      throw new Error('Electron API not available');
    }
  }

  /**
   * Read file content as blob
   */
  private async readFile(filePath: string): Promise<Blob> {
    // This would need to be implemented with Electron API
    // For now, throw error
    throw new Error('File reading not yet implemented');
  }

  /**
   * Delete file using Electron API
   */
  private async deleteFile(filePath: string): Promise<void> {
    // This would need to be implemented with Electron API
    // For now, just log
    console.log(`🗑️ Would delete file: ${filePath}`);
  }

  /**
   * Write text file
   */
  private async writeTextFile(filePath: string, content: string): Promise<void> {
    const blob = new Blob([content], { type: 'application/json' });
    const buffer = await blob.arrayBuffer();
    
    if (window.electronAPI) {
      await window.electronAPI.saveFile(buffer, filePath);
    }
  }

  /**
   * Generate unique temp ID
   */
  private generateTempId(): string {
    return `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Destroy manager and cleanup
   */
  public destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    
    // Cancel all pending temp files
    this.tempFiles.forEach((_, id) => {
      this.cancelTemp(id);
    });
    
    console.log('🔥 TempFileManager destroyed');
  }
}