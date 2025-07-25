import { BrowserWindow, screen, ipcMain } from 'electron';
import { EventEmitter } from 'events';
import { WindowConfig, RecordingArea, RecordingStatus, AudioLevels, WebcamPosition, PreviewPosition } from '../../types/RecordingUI';

export class WindowManager extends EventEmitter {
  private windows: Map<string, BrowserWindow> = new Map();
  private recordingArea: RecordingArea | null = null;
  
  // Track current webcam settings for preview positioning
  private currentWebcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' = 'top-right';
  private currentWebcamSize: 'small' | 'medium' | 'large' = 'medium';
  private currentWebcamShape: 'rounded-square' | 'circle' = 'rounded-square';

  constructor() {
    super();
    this.setupIPCHandlers();
  }

  async createRecordingOverlay(): Promise<BrowserWindow> {
    try {
      const overlayWindow = new BrowserWindow({
        width: 380,
        height: 160,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: false,
        movable: true,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false
        }
      });

      // Set window to exclude from screen capture on macOS
      if (process.platform === 'darwin') {
        overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        // Try multiple approaches to exclude from screen capture
        try {
          // Method 1: Content protection (prevents screenshots of window content)
          overlayWindow.setContentProtection(true);
          
          // Method 2: Try to set as overlay window type
          const win = overlayWindow as any;
          if (win.setWindowLevel) {
            // Use floating window level (above most windows)
            win.setWindowLevel(8); // kCGFloatingWindowLevel
          }
          
          console.log('✅ Overlay window configured for screen capture exclusion');
        } catch (error) {
          console.warn('⚠️ Could not fully configure screen capture exclusion:', error);
        }
      }

      // Intelligent positioning based on recording area
      this.positionOverlay(overlayWindow, 'recording-controls');
      
      // Create overlay directory if it doesn't exist
      await this.ensureOverlayDirectory();
      
      // Load the overlay HTML
      await overlayWindow.loadFile('src/overlay/recording-overlay.html');
      
      this.windows.set('recording-overlay', overlayWindow);
      
      // Handle window events
      this.setupWindowEventHandlers(overlayWindow, 'recording-overlay');
      
      // Send initial webcam settings to recording overlay when ready
      overlayWindow.webContents.once('dom-ready', () => {
        overlayWindow.webContents.send('initial-webcam-settings', {
          position: this.currentWebcamPosition,
          size: this.currentWebcamSize,
          shape: this.currentWebcamShape
        });
      });
      
      console.log('✅ Recording overlay created successfully');
      return overlayWindow;
    } catch (error) {
      console.error('❌ Failed to create recording overlay:', error);
      throw error;
    }
  }

  async createWebcamPreview(): Promise<BrowserWindow> {
    try {
      // Force exact 1:1 aspect ratio - 200x200px for perfect square (default small size)
      // Add 16px (8px padding on each side) for drop shadow space
      const contentSize = 200;
      const shadowPadding = 16;
      const exactSize = contentSize + shadowPadding;
      const previewWindow = new BrowserWindow({
        width: exactSize,
        height: exactSize, // Perfect 1:1 aspect ratio
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        hasShadow: false, // Disable OS shadow - using advanced CSS shadow system
        vibrancy: undefined, // Disable macOS vibrancy effects
        visualEffectState: 'inactive', // Disable visual effects
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
          backgroundThrottling: false // Prevent video throttling
        }
      });

      // Set window to show webcam position preview (should be visible but not interfere)
      if (process.platform === 'darwin') {
        previewWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        try {
          // Make this window visible but at a level that shows webcam position
          const win = previewWindow as any;
          if (win.setWindowLevel) {
            // Use floating window level to stay above Mission Control
            win.setWindowLevel(8); // kCGFloatingWindowLevel - prevents Mission Control shrinking
          }
          
          // Additional macOS specific settings to prevent Mission Control interference
          if (win.setIgnoreMouseEvents) {
            // Make window ignore mouse events to prevent interference
            win.setIgnoreMouseEvents(true, { forward: true });
          }
          
          console.log('✅ Webcam preview window configured for Mission Control immunity');
        } catch (error) {
          console.warn('⚠️ Could not configure webcam preview window:', error);
        }
      }

      // Force window to be visible and ensure it's not hidden
      previewWindow.show();
      previewWindow.focus();
      
      console.log(`📹 Webcam preview window created: ${previewWindow.getSize()} at ${previewWindow.getPosition()}`);

      this.positionOverlay(previewWindow, 'webcam-preview');
      
      await previewWindow.loadFile('src/overlay/webcam-preview.html');
      
      // The webcam preview window will handle its own camera access directly

      this.windows.set('webcam-preview', previewWindow);
      
      // Send initial size and shape to preview window when DOM is ready
      previewWindow.webContents.once('dom-ready', () => {
        // Position the preview correctly based on current settings AFTER DOM is ready
        this.repositionWebcamPreview(this.currentWebcamPosition, this.currentWebcamSize);
        
        // Send size and shape updates to sync CSS custom properties
        previewWindow.webContents.send('webcam-size-update', this.currentWebcamSize);
        previewWindow.webContents.send('webcam-shape-update', this.currentWebcamShape);
        
        console.log(`📹 Synced preview window with size: ${this.currentWebcamSize}, shape: ${this.currentWebcamShape}`);
      });
      
      // Handle window events
      this.setupWindowEventHandlers(previewWindow, 'webcam-preview');
      
      console.log('✅ Webcam preview created successfully');
      return previewWindow;
    } catch (error) {
      console.error('❌ Failed to create webcam preview:', error);
      throw error;
    }
  }

  private positionOverlay(window: BrowserWindow, type: 'recording-controls' | 'webcam-preview'): void {
    const displays = screen.getAllDisplays();
    const primaryDisplay = displays[0];
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
    
    const margin = 20;
    let x: number, y: number;

    switch (type) {
      case 'recording-controls':
        // Bottom center of screen
        x = (screenWidth - 380) / 2;
        y = screenHeight - 160 - margin;
        break;
        
      case 'webcam-preview':
        // Position where webcam will appear in final video (default: top-right)
        x = screenWidth - 300 - margin;
        y = margin;
        break;
    }

    window.setPosition(x, y);
    console.log(`📍 Positioned ${type} at (${x}, ${y})`);
  }

  // New method to position webcam preview based on current webcam settings
  repositionWebcamPreview(position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left', size: 'small' | 'medium' | 'large'): void {
    const previewWindow = this.windows.get('webcam-preview');
    if (!previewWindow) {
      console.warn('⚠️ Cannot reposition webcam preview - window not found');
      return;
    }

    // Use recording area if available, otherwise fall back to screen area
    let areaWidth: number, areaHeight: number, areaX: number, areaY: number;
    
    if (this.recordingArea) {
      // Position relative to recording area (for window recording or future recording areas)
      areaWidth = this.recordingArea.width;
      areaHeight = this.recordingArea.height;
      areaX = this.recordingArea.x;
      areaY = this.recordingArea.y;
      
      console.log(`📐 Using recording area: ${areaWidth}x${areaHeight} at (${areaX}, ${areaY})`);
    } else {
      // Fallback to screen work area (for full screen recording)
      const displays = screen.getAllDisplays();
      const primaryDisplay = displays[0];
      const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
      const { x: screenX, y: screenY } = primaryDisplay.workArea;
      
      areaWidth = screenWidth;
      areaHeight = screenHeight;
      areaX = screenX;
      areaY = screenY;
      
      console.log(`📐 Using screen work area (fallback): ${areaWidth}x${areaHeight} at (${areaX}, ${areaY})`);
    }
    
    // Use larger margin for better visual balance and account for recording area edges
    const margin = 30;
    
    // Force exact 1:1 dimensions for perfect aspect ratio
    // Add shadow padding to window size but keep content size consistent
    const contentSizes = {
      small: 200,   // 200x200px content
      medium: 240,  // 240x240px content
      large: 280    // 280x280px content
    };
    const shadowPadding = 16; // 8px padding on each side for drop shadow
    
    const contentSize = contentSizes[size];
    const exactSize = contentSize + shadowPadding; // Window size includes shadow padding
    
    // Always perfect 1:1 aspect ratio
    // Note: exactSize used for both width and height to maintain 1:1
    
    // Calculate position for each corner based on the recording area (not screen)
    // This ensures the webcam stays within the recorded video bounds
    let x: number, y: number;
    
    switch (position) {
      case 'top-left':
        // Anchor to top-left of recording area
        x = areaX + margin;
        y = areaY + margin;
        break;
      case 'top-right':
        // Anchor to top-right of recording area
        x = areaX + areaWidth - exactSize - margin;
        y = areaY + margin;
        break;
      case 'bottom-left':
        // Anchor to bottom-left of recording area
        x = areaX + margin;
        y = areaY + areaHeight - exactSize - margin;
        break;
      case 'bottom-right':
        // Anchor to bottom-right of recording area
        x = areaX + areaWidth - exactSize - margin;
        y = areaY + areaHeight - exactSize - margin;
        break;
    }
    
    // Resize and reposition to maintain corner anchoring within recording bounds
    previewWindow.setSize(exactSize, exactSize);
    previewWindow.setPosition(Math.round(x), Math.round(y));
    
    const areaType = this.recordingArea ? 'recording area' : 'screen area';
    console.log(`📹 Positioned webcam preview at ${position} (${size}) relative to ${areaType}: (${Math.round(x)}, ${Math.round(y)}) - ${exactSize}x${exactSize} with ${margin}px margin`);
  }

  private setupIPCHandlers(): void {
    // IPC handlers for renderer process communication
    ipcMain.handle('window-manager:create-recording-overlay', async (_, webcamSettings) => {
      // Update current webcam settings if provided
      if (webcamSettings) {
        this.currentWebcamPosition = webcamSettings.position || this.currentWebcamPosition;
        this.currentWebcamSize = webcamSettings.size || this.currentWebcamSize;
        this.currentWebcamShape = webcamSettings.shape || this.currentWebcamShape;
        console.log('🎛️ Updated webcam settings from renderer:', webcamSettings);
      }
      await this.createRecordingOverlay();
      return { success: true }; // Return serializable object instead of BrowserWindow
    });

    ipcMain.handle('window-manager:create-webcam-preview', async () => {
      await this.createWebcamPreview();
      return { success: true }; // Return serializable object instead of BrowserWindow
    });

    ipcMain.handle('window-manager:has-webcam-preview', () => {
      return { exists: this.hasWindow('webcam-preview') };
    });

    ipcMain.on('window-manager:update-recording-status', (event, status: RecordingStatus) => {
      this.updateRecordingStatus(status);
    });

    ipcMain.on('window-manager:update-audio-levels', (event, levels: AudioLevels) => {
      this.updateAudioLevels(levels);
    });

    ipcMain.on('window-manager:update-webcam-position', (event, position: WebcamPosition) => {
      this.updateWebcamPosition(position);
    });

    ipcMain.on('window-manager:close-webcam-preview', () => {
      this.closeWebcamPreview();
    });

    ipcMain.on('window-manager:close-all-overlays', () => {
      this.closeAllOverlays();
    });

    // Recording controls from overlay windows
    ipcMain.on('recording:stop', () => {
      console.log('🛑 Stop recording requested from overlay');
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:stop');
    });

    ipcMain.on('recording:pause', () => {
      console.log('⏸️ Pause recording requested from overlay');
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:pause');
    });

    ipcMain.on('recording:toggle-audio', (event, audioType: 'mic' | 'system') => {
      console.log(`🔊 Toggle ${audioType} audio requested from overlay`);
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:audio-toggle', audioType);
    });

    // Webcam controls from overlay windows
    ipcMain.on('webcam:change-position', (_event, position: WebcamPosition) => {
      console.log(`📹 Webcam position change requested: ${position}`);
      this.currentWebcamPosition = position;
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:webcam-position-change', position);
      // Update the preview window position immediately
      this.repositionWebcamPreview(this.currentWebcamPosition, this.currentWebcamSize);
    });

    ipcMain.on('webcam:change-size', (_event, size: 'small' | 'medium' | 'large') => {
      console.log(`📹 Webcam size change requested: ${size}`);
      this.currentWebcamSize = size;
      // Forward to renderer process  
      this.broadcastToRenderer('recording-controls:webcam-size-change', size);
      // Update the preview window size immediately
      this.repositionWebcamPreview(this.currentWebcamPosition, this.currentWebcamSize);
      // Send size update to preview window AFTER repositioning
      const previewWindow = this.windows.get('webcam-preview');
      if (previewWindow && !previewWindow.isDestroyed()) {
        // Use shorter delay for smoother transitions
        setTimeout(() => {
          previewWindow.webContents.send('webcam-size-update', size);
          console.log(`📏 Sent size update: ${size} to preview window`);
        }, 16); // ~1 frame at 60fps for smoother transition
      }
    });

    ipcMain.on('webcam:change-shape', (_event, shape: 'rounded-square' | 'circle') => {
      console.log(`🎨 Webcam shape change requested: ${shape}`);
      this.currentWebcamShape = shape;
      // Forward to renderer process
      this.broadcastToRenderer('recording-controls:webcam-shape-change', shape);
      // Send shape update to preview window
      const previewWindow = this.windows.get('webcam-preview');
      if (previewWindow && !previewWindow.isDestroyed()) {
        previewWindow.webContents.send('webcam-shape-update', shape);
      }
    });

    // Preview position updates
    ipcMain.on('preview:change-position', (event, position: PreviewPosition) => {
      console.log(`🔄 Preview position change requested: ${position}`);
      const previewWindow = this.windows.get('webcam-preview');
      if (previewWindow) {
        this.repositionPreview(previewWindow, position);
      }
    });

    // Recording area updates
    ipcMain.on('window-manager:set-recording-area', (event, area: RecordingArea) => {
      console.log(`📏 Recording area set:`, area);
      this.setRecordingArea(area);
    });
  }

  private broadcastToRenderer(channel: string, ...args: any[]): void {
    // Send message to all renderer processes (usually main window)
    const allWindows = BrowserWindow.getAllWindows();
    allWindows.forEach(window => {
      if (!window.isDestroyed() && window.webContents) {
        try {
          window.webContents.send(channel, ...args);
        } catch (error) {
          console.warn(`⚠️ Failed to send message to renderer: ${error}`);
        }
      }
    });
  }

  private repositionPreview(window: BrowserWindow, position: PreviewPosition): void {
    const displays = screen.getAllDisplays();
    const primaryDisplay = displays[0];
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
    const margin = 20;
    
    let x: number, y: number;

    switch (position) {
      case 'top-left':
        x = margin;
        y = margin;
        break;
      case 'top-right':
        x = screenWidth - 300 - margin;
        y = margin;
        break;
      case 'bottom-left':
        x = margin;
        y = screenHeight - 225 - margin;
        break;
      case 'bottom-right':
        x = screenWidth - 300 - margin;
        y = screenHeight - 225 - margin;
        break;
    }

    window.setPosition(x, y);
    console.log(`📍 Repositioned preview to ${position} at (${x}, ${y})`);
  }

  private setupWindowEventHandlers(window: BrowserWindow, type: string): void {
    // Handle window close
    window.on('closed', () => {
      console.log(`🪟 ${type} window closed`);
      this.handleWindowClosed(window);
    });

    // Handle crashes - use 'render-process-gone' instead of deprecated 'crashed'
    window.webContents.on('render-process-gone', (_event, details) => {
      console.error(`💥 ${type} window render process gone:`, details.reason);
      this.handleWindowCrash(window, type);
    });

    // Handle unresponsive
    window.webContents.on('unresponsive', () => {
      console.warn(`⚠️ ${type} window became unresponsive`);
    });

    window.webContents.on('responsive', () => {
      console.log(`✅ ${type} window became responsive again`);
    });
  }

  private handleWindowClosed(window: BrowserWindow): void {
    // Clean up references
    for (const [key, win] of this.windows.entries()) {
      if (win === window) {
        this.windows.delete(key);
        console.log(`🧹 Cleaned up reference for ${key}`);
        break;
      }
    }
  }

  private async handleWindowCrash(crashedWindow: BrowserWindow, type: string): Promise<void> {
    try {
      console.log(`🔄 Attempting to recreate crashed ${type} window`);
      
      // Remove crashed window reference
      this.windows.delete(type);
      
      // Recreate based on type
      if (type === 'recording-overlay') {
        await this.createRecordingOverlay();
      } else if (type === 'webcam-preview') {
        // Note: Would need webcam stream reference to recreate
        console.warn('Cannot recreate webcam preview without stream reference');
      }
      
    } catch (error) {
      console.error(`❌ Failed to recreate crashed ${type} window:`, error);
    }
  }

  updateRecordingStatus(status: RecordingStatus): void {
    // Send status to all overlay windows
    this.windows.forEach((window, key) => {
      if (!window.isDestroyed() && window.webContents) {
        try {
          window.webContents.send('recording-status-update', status);
        } catch (error) {
          console.warn(`⚠️ Failed to send status update to ${key}:`, error);
        }
      }
    });
  }

  updateAudioLevels(levels: AudioLevels): void {
    const overlayWindow = this.windows.get('recording-overlay');
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      try {
        overlayWindow.webContents.send('audio-levels-update', levels);
      } catch (error) {
        console.warn('⚠️ Failed to send audio levels update:', error);
      }
    }
  }

  updateWebcamPosition(position: WebcamPosition): void {
    // Send position update to preview window
    const previewWindow = this.windows.get('webcam-preview');
    if (previewWindow && !previewWindow.isDestroyed()) {
      try {
        previewWindow.webContents.send('webcam-position-update', position);
      } catch (error) {
        console.warn('⚠️ Failed to send webcam position update:', error);
      }
    }
  }

  closeWebcamPreview(): void {
    console.log('🚪 Closing webcam preview window');
    
    const webcamWindow = this.windows.get('webcam-preview');
    if (webcamWindow && !webcamWindow.isDestroyed()) {
      try {
        webcamWindow.close();
        this.windows.delete('webcam-preview');
        console.log('✅ Webcam preview window closed');
      } catch (error) {
        console.warn('⚠️ Error closing webcam preview window:', error);
      }
    }
  }

  closeAllOverlays(): void {
    console.log('🚪 Closing all overlay windows');
    
    this.windows.forEach((window, key) => {
      if (!window.isDestroyed()) {
        try {
          window.close();
          console.log(`✅ Closed ${key} window`);
        } catch (error) {
          console.warn(`⚠️ Error closing ${key} window:`, error);
        }
      }
    });
    
    this.windows.clear();
    console.log('🧹 All overlay windows closed and references cleared');
  }

  setRecordingArea(area: RecordingArea): void {
    this.recordingArea = area;
    console.log('📏 Recording area updated:', area);
  }

  getWindow(type: string): BrowserWindow | undefined {
    return this.windows.get(type);
  }

  hasWindow(type: string): boolean {
    const window = this.windows.get(type);
    return window != null && !window.isDestroyed();
  }

  private async ensureOverlayDirectory(): Promise<void> {
    const fs = await import('fs');
    const path = await import('path');
    
    try {
      const overlayDir = path.join(__dirname, '..', 'overlay');
      await fs.promises.mkdir(overlayDir, { recursive: true });
    } catch (error) {
      console.warn('⚠️ Could not create overlay directory:', error);
    }
  }

  // Cleanup method for graceful shutdown
  destroy(): void {
    console.log('🔥 Destroying WindowManager');
    
    // Remove all IPC listeners
    ipcMain.removeAllListeners('recording:stop');
    ipcMain.removeAllListeners('recording:pause');
    ipcMain.removeAllListeners('recording:toggle-audio');
    ipcMain.removeAllListeners('webcam:change-position');
    ipcMain.removeAllListeners('webcam:change-size');
    ipcMain.removeAllListeners('webcam:change-shape');
    ipcMain.removeAllListeners('preview:change-position');
    
    // Close all windows
    this.closeAllOverlays();
    
    // Remove all event listeners
    this.removeAllListeners();
    
    console.log('✅ WindowManager destroyed');
  }
}