export interface SaveFileOptions {
  defaultPath?: string;
  filters?: Array<{
    name: string;
    extensions: string[];
  }>;
}

export class FileService {
  private static instance: FileService;
  
  public static getInstance(): FileService {
    if (!FileService.instance) {
      FileService.instance = new FileService();
    }
    return FileService.instance;
  }
  
  generateFileName(prefix: string = 'screenrec', extension: string = 'webm'): string {
    const now = new Date();
    const timestamp = now.toISOString()
      .replace(/[:.]/g, '-')
      .slice(0, -5); // Remove milliseconds and Z
    
    return `${prefix}_${timestamp}.${extension}`;
  }
  
  async saveRecording(blob: Blob, fileName?: string, recordingType?: 'fullscreen' | 'cropped' | 'backup'): Promise<string> {
    try {
      const finalFileName = fileName || this.generateFileName();
      
      // Convert blob to array buffer
      const arrayBuffer = await blob.arrayBuffer();
      
      // Try Electron's native auto-save first
      if (window.electronAPI) {
        console.log(`Auto-saving ${recordingType || 'fullscreen'} recording to default path`);
        const filePath = await window.electronAPI.saveFile(arrayBuffer, finalFileName, recordingType);
        return filePath;
      }
      
      // Use File System Access API if available (Chrome-based)
      if ('showSaveFilePicker' in window) {
        const fileHandle = await (window as any).showSaveFilePicker({
          suggestedName: finalFileName,
          types: [{
            description: 'Video files',
            accept: {
              'video/webm': ['.webm'],
              'video/mp4': ['.mp4']
            }
          }]
        });
        
        const writable = await fileHandle.createWritable();
        await writable.write(new Uint8Array(arrayBuffer));
        await writable.close();
        
        return fileHandle.name;
      }
      
      // Fallback: Download via anchor tag
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = finalFileName;
      a.style.display = 'none';
      
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      // Clean up the URL after a delay
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      
      return finalFileName;
      
    } catch (error) {
      console.error('Error saving recording:', error);
      throw new Error(`Failed to save recording: ${error.message}`);
    }
  }
  
  async openFileLocation(filePath: string): Promise<void> {
    try {
      if (window.electronAPI) {
        await window.electronAPI.openFileLocation(filePath);
      } else {
        console.log('Would open file location:', filePath);
      }
    } catch (error) {
      console.error('Error opening file location:', error);
      throw new Error(`Failed to open file location: ${error.message}`);
    }
  }
  
  getDefaultSavePath(): string {
    // This would typically come from main process
    // For now, return a reasonable default
    return '~/Downloads';
  }
  
  formatFileSize(bytes: number): string {
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 Bytes';
    
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = (bytes / Math.pow(1024, i)).toFixed(2);
    
    return `${size} ${sizes[i]}`;
  }
  
  getFileExtensionFromMimeType(mimeType: string): string {
    const mimeMap: { [key: string]: string } = {
      'video/webm': '.webm',
      'video/mp4': '.mp4',
      'video/avi': '.avi',
      'video/mov': '.mov',
      'video/quicktime': '.mov'
    };
    
    return mimeMap[mimeType] || '.webm';
  }
  
  validateFileName(fileName: string): boolean {
    // Check for invalid characters in filename
    const invalidChars = /[<>:"/\\|?*]/g;
    return !invalidChars.test(fileName) && fileName.length > 0 && fileName.length < 255;
  }
  
  sanitizeFileName(fileName: string): string {
    // Replace invalid characters with underscores
    const invalidChars = /[<>:"/\\|?*]/g;
    return fileName.replace(invalidChars, '_').slice(0, 254);
  }
  
  async estimateAvailableSpace(): Promise<number> {
    try {
      // Use Storage API if available
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        const available = (estimate.quota || 0) - (estimate.usage || 0);
        return available;
      }
      
      // Fallback: return a large number (we can't really know)
      return Number.MAX_SAFE_INTEGER;
      
    } catch (error) {
      console.warn('Could not estimate available space:', error);
      return Number.MAX_SAFE_INTEGER;
    }
  }
  
  checkSpaceRequirement(estimatedSize: number, availableSpace: number): boolean {
    // Add 10% buffer for safety
    const requiredSpace = estimatedSize * 1.1;
    return availableSpace >= requiredSpace;
  }
}