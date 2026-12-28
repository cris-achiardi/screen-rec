import { BrowserWindow, screen, ipcMain } from 'electron';
import { EventEmitter } from 'events';
import { SECURE_WEB_PREFERENCES } from '../security';
import { WindowConfig, RecordingArea, RecordingStatus, AudioLevels, WebcamPosition, PreviewPosition } from '../../types/RecordingUI';

declare const OVERLAY_PRELOAD_WEBPACK_ENTRY: string;

export class WindowManager extends EventEmitter {
  private windows: Map<string, BrowserWindow> = new Map();
  private recordingArea: RecordingArea | null = null;
  
  // Webcam window sizing constants
  private static readonly WEBCAM_PADDING = 20; // Padding around webcam content
  private static readonly WEBCAM_SIZES = {
    small: { content: 200, window: 240 },   // 200px + 20px padding
    medium: { content: 240, window: 280 },  // 240px + 20px padding  
    large: { content: 280, window: 320 }    // 280px + 20px padding
  };
  
  // Track current webcam settings
  private currentWebcamSize: 'small' | 'medium' | 'large' = 'medium';
  private currentWebcamShape: 'rounded-square' | 'circle' = 'rounded-square';

  constructor() {
    super();
    this.setupIPCHandlers();
  }

  async createRecordingOverlay(demoSettings?: { showControlsInRecording?: boolean }): Promise<BrowserWindow> {
    try {
      const overlayWindow = new BrowserWindow({
        // Set initial small size, will resize to content after load
        width: 100,
        height: 100,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: false,
        movable: true,
        roundedCorners: false, // Disable system rounded corners, let CSS handle it
        focusable: false, // Prevent window from showing focus borders
        hasShadow: false, // Disable window shadow
        vibrancy: undefined, // Disable macOS vibrancy effects
        visualEffectState: 'inactive', // Disable visual effects
        show: false, // Don't show until positioned correctly
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: OVERLAY_PRELOAD_WEBPACK_ENTRY
        }
      });

      // Set window to be visible on all workspaces but INCLUDE in screen capture
      if (process.platform === 'darwin') {
        overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        // Configure window to be HIDDEN from screen recordings
        try {
          const win = overlayWindow as any;
          
          // CONDITIONAL: Hide recording controls from screen capture (unless demo mode)
          const shouldHideControls = !demoSettings?.showControlsInRecording;
          if (win.setContentProtection && shouldHideControls) {
            win.setContentProtection(true);
            console.log('🔒 Recording overlay HIDDEN from screen capture');
          } else if (demoSettings?.showControlsInRecording) {
            console.log('📺 Recording overlay VISIBLE in screen capture (demo mode)');
          }
          
          // Set window level to stay above other windows
          if (win.setWindowLevel) {
            // Use floating window level (above most windows)
            win.setWindowLevel(8); // kCGFloatingWindowLevel
          }
          
          console.log('✅ Overlay window configured to be hidden from recordings');
        } catch (error) {
          console.warn('⚠️ Could not configure overlay window:', error);
        }
      }

      // Create overlay directory if it doesn't exist
      await this.ensureOverlayDirectory();
      
      // Load the overlay HTML
      await overlayWindow.loadFile('src/overlay/recording-overlay.html');
      
      this.windows.set('recording-overlay', overlayWindow);
      
      // Handle window events
      this.setupWindowEventHandlers(overlayWindow, 'recording-overlay');
      
      // Use ready-to-show event instead of dom-ready for more reliable timing
      overlayWindow.once('ready-to-show', async () => {
        console.log('🎛️ Overlay window ready-to-show event fired');
        console.log('🔍 Window state before sizing:', { 
          size: overlayWindow.getSize(), 
          position: overlayWindow.getPosition(),
          visible: overlayWindow.isVisible()
        });
        
        // Small delay to ensure content is fully rendered
        setTimeout(async () => {
          try {
            console.log('🔍 Starting content size measurement...');
            
            // Get content dimensions by evaluating in renderer
            const contentSize = await overlayWindow.webContents.executeJavaScript(`
              (() => {
                console.log('🔍 Measuring content size...');
                const overlay = document.querySelector('.recording-overlay');
                console.log('📦 Overlay element:', overlay);
                if (overlay) {
                  const rect = overlay.getBoundingClientRect();
                  console.log('📏 Overlay rect:', rect);
                  console.log('📏 Overlay actual width/height:', rect.width, rect.height);
                  
                  // Use correct window dimensions for final design
                  const size = {
                    width: 477,
                    height: 62
                  };
                  console.log('📐 Using Figma design size:', size);
                  return size;
                }
                console.log('⚠️ Using fallback size');
                return { width: 477, height: 62 }; // Correct design size
              })()
            `);
            
            console.log(`📏 Content size determined: ${contentSize.width}x${contentSize.height}`);
            
            // Validate content size
            if (contentSize.width > 0 && contentSize.height > 0) {
              // Resize window to content size
              overlayWindow.setSize(contentSize.width, contentSize.height);
              console.log(`📐 Window resized to: ${contentSize.width}x${contentSize.height}`);
            } else {
              console.warn('⚠️ Invalid content size, using fallback');
              overlayWindow.setSize(477, 62);
            }
            
            // Position window
            this.positionOverlay(overlayWindow, 'recording-controls');
            
            // Now show the window
            overlayWindow.show();
            console.log('✅ Recording overlay positioned and shown');
            
          } catch (error) {
            console.error('❌ Error sizing/positioning overlay:', error);
            // Fallback: use default size and show anyway
            overlayWindow.setSize(477, 62);
            this.positionOverlay(overlayWindow, 'recording-controls');
            overlayWindow.show();
            console.log('✅ Recording overlay shown with fallback sizing');
          }
        }, 200); // Increased delay
      });
      
      // Also send initial settings on dom-ready
      overlayWindow.webContents.once('dom-ready', () => {
        console.log('🎛️ Overlay DOM ready, sending initial settings');
        overlayWindow.webContents.send('initial-webcam-settings', {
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

  async createAreaSelector(): Promise<BrowserWindow> {
    try {
      // Get primary display for fullscreen area selection
      const displays = screen.getAllDisplays();
      const primaryDisplay = displays[0];
      
      // Use work area for window size (available desktop space excluding menu bar)
      const { width: workWidth, height: workHeight, x: workX, y: workY } = primaryDisplay.workArea;
      
      // Get full bounds for reference
      const { width: screenWidth, height: screenHeight, x: screenX, y: screenY } = primaryDisplay.bounds;
      
      console.log(`📐 Creating work area selector: ${workWidth}x${workHeight} at (${workX}, ${workY})`);
      console.log(`📐 Full screen bounds: ${screenWidth}x${screenHeight} at (${screenX}, ${screenY})`);
      
      // Create window covering only work area (no menu bar area)
      const selectorWindow = new BrowserWindow({
        width: workWidth,
        height: workHeight,
        x: workX,
        y: workY,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        hasShadow: false,
        vibrancy: undefined,
        visualEffectState: 'inactive',
        titleBarStyle: 'hidden',
        roundedCorners: false,
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: OVERLAY_PRELOAD_WEBPACK_ENTRY,
          backgroundThrottling: false
        }
      });

      // Configure window for area selection on macOS
      if (process.platform === 'darwin') {
        selectorWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        try {
          const win = selectorWindow as any;
          if (win.setWindowLevel) {
            // Use modal panel level for area selection
            win.setWindowLevel(12); // kCGModalPanelWindowLevel - above everything
          }
          
          console.log('✅ Area selector window configured for macOS');
        } catch (error) {
          console.warn('⚠️ Could not configure area selector window:', error);
        }
      }

      // Show window immediately for area selection
      selectorWindow.show();
      selectorWindow.focus();
      
      // Load area selector HTML with error handling
      console.log('📂 Loading area selector HTML file...');
      try {
        await selectorWindow.loadFile('src/area-selector/area-selector.html');
        console.log('✅ Area selector HTML loaded successfully');
      } catch (loadError) {
        console.error('❌ Failed to load area selector HTML:', loadError);
        throw loadError;
      }
      
      // Send work area dimensions to constrain selection
      selectorWindow.webContents.once('dom-ready', () => {
        console.log('📐 Area selector DOM ready - sending work area data');
        const workAreaData = {
          workArea: { x: 0, y: 0, width: workWidth, height: workHeight }, // Window coordinates start at 0,0
          fullScreen: { x: screenX, y: screenY, width: screenWidth, height: screenHeight },
          workAreaOffset: { x: workX, y: workY } // Actual work area position on screen for coordinate conversion
        };
        console.log('📐 Sending work area data to area selector:', workAreaData);
        selectorWindow.webContents.send('area-selector:work-area', workAreaData);
      });
      
      this.windows.set('area-selector', selectorWindow);
      
      // Handle window events
      this.setupWindowEventHandlers(selectorWindow, 'area-selector');
      
      console.log('✅ Area selector created successfully');
      return selectorWindow;
    } catch (error) {
      console.error('❌ Failed to create area selector:', error);
      throw error;
    }
  }

  async createRecordingAreaOverlay(demoSettings?: { showAreaSelectorInRecording?: boolean }): Promise<BrowserWindow> {
    try {
      // Get display information for positioning
      const displays = screen.getAllDisplays();
      const primaryDisplay = displays[0];
      const screenBounds = primaryDisplay.bounds;
      
      console.log('📺 Creating recording area overlay window...');
      
      // Create transparent fullscreen window to show recording boundaries
      const overlayWindow = new BrowserWindow({
        width: screenBounds.width,
        height: screenBounds.height,
        x: screenBounds.x,
        y: screenBounds.y,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        hasShadow: false,
        vibrancy: undefined,
        visualEffectState: 'inactive',
        titleBarStyle: 'hidden',
        roundedCorners: false,
        focusable: false, // Prevent window from taking focus
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: OVERLAY_PRELOAD_WEBPACK_ENTRY,
          backgroundThrottling: false
        }
      });

      // Configure window for recording area overlay on macOS
      if (process.platform === 'darwin') {
        overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        try {
          const win = overlayWindow as any;
          if (win.setWindowLevel) {
            // Use floating window level to stay visible but not interfere
            win.setWindowLevel(8); // kCGFloatingWindowLevel
          }
          
          // Make window ignore mouse events to prevent interference
          if (win.setIgnoreMouseEvents) {
            win.setIgnoreMouseEvents(true, { forward: true });
          }
          
          // CONDITIONAL: Exclude overlay from screen capture (unless demo mode)
          const shouldHideAreaSelector = !demoSettings?.showAreaSelectorInRecording;
          if (win.setContentProtection && shouldHideAreaSelector) {
            win.setContentProtection(true);
            console.log('🔒 Recording area overlay excluded from screen capture');
          } else if (demoSettings?.showAreaSelectorInRecording) {
            console.log('📺 Recording area overlay VISIBLE in screen capture (demo mode)');
          }
          
          console.log('✅ Recording area overlay window configured for macOS');
        } catch (error) {
          console.warn('⚠️ Could not configure recording area overlay window:', error);
        }
      }

      // Load recording area overlay HTML
      await overlayWindow.loadFile('src/overlay/recording-area-overlay.html');
      
      // Initially hidden - will be shown when recording starts
      overlayWindow.hide();
      
      this.windows.set('recording-area-overlay', overlayWindow);
      
      // Handle window events
      this.setupWindowEventHandlers(overlayWindow, 'recording-area-overlay');
      
      console.log('✅ Recording area overlay created successfully');
      return overlayWindow;
    } catch (error) {
      console.error('❌ Failed to create recording area overlay:', error);
      throw error;
    }
  }

  async createWebcamPreview(): Promise<BrowserWindow> {
    try {
      // Get current webcam window size based on setting
      const sizeConfig = WindowManager.WEBCAM_SIZES[this.currentWebcamSize];
      const windowSize = sizeConfig.window;
      
      // Get display information for top-right positioning
      const displays = screen.getAllDisplays();
      const primaryDisplay = displays[0];
      const workArea = primaryDisplay.workArea;
      
      // Position window at top-right corner with 24px margins
      const margin = 24;
      const topRightX = workArea.x + workArea.width - windowSize - margin;
      const topRightY = workArea.y + margin;
      
      console.log(`📐 Creating webcam window at top-right: ${windowSize}x${windowSize} at (${topRightX}, ${topRightY}) with ${margin}px margins`);
      
      // Create compact draggable window sized to webcam content + padding
      const previewWindow = new BrowserWindow({
        width: windowSize,
        height: windowSize,
        x: topRightX,
        y: topRightY,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: false,
        movable: true, // Enable dragging
        minimizable: false,
        maximizable: false,
        hasShadow: true, // Enable shadow for better visibility
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: OVERLAY_PRELOAD_WEBPACK_ENTRY,
          backgroundThrottling: false
        }
      });

      // Configure for macOS
      if (process.platform === 'darwin') {
        previewWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        try {
          const win = previewWindow as any;
          if (win.setWindowLevel) {
            // Use a lower window level to ensure draggability
            win.setWindowLevel(3); // kCGNormalWindowLevel + 3 (above normal windows but still draggable)
          }
          console.log('✅ Webcam preview window configured for macOS with draggable window level');
        } catch (error) {
          console.warn('⚠️ Could not configure webcam preview window:', error);
        }
      }

      await previewWindow.loadFile('src/overlay/webcam-preview.html');
      this.windows.set('webcam-preview', previewWindow);
      
      // Send initial settings when DOM is ready
      previewWindow.webContents.once('dom-ready', () => {
        previewWindow.webContents.send('webcam-size-update', this.currentWebcamSize);
        previewWindow.webContents.send('webcam-shape-update', this.currentWebcamShape);
        console.log(`📹 Webcam window initialized: size=${this.currentWebcamSize}, shape=${this.currentWebcamShape}`);
      });
      
      this.setupWindowEventHandlers(previewWindow, 'webcam-preview');
      previewWindow.show();
      
      console.log('✅ Simplified webcam preview created successfully');
      return previewWindow;
    } catch (error) {
      console.error('❌ Failed to create webcam preview:', error);
      throw error;
    }
  }

  async createSpeakerNotes(demoSettings?: { showSpeakerNotesInRecording?: boolean }): Promise<BrowserWindow> {
    try {
      // Get display information for positioning
      const displays = screen.getAllDisplays();
      const primaryDisplay = displays[0];
      const workArea = primaryDisplay.workArea;
      
      // Default size and position (left side of screen)
      const defaultWidth = 400;
      const defaultHeight = 500;
      const margin = 40;
      const leftX = workArea.x + margin;
      const centerY = workArea.y + (workArea.height - defaultHeight) / 2;
      
      // Create floating Speaker Notes window
      const speakerNotesWindow = new BrowserWindow({
        width: defaultWidth,
        height: defaultHeight,
        x: leftX,
        y: centerY,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        frame: false,
        resizable: true, // Enable resizing
        movable: true, // Enable dragging
        minimizable: false,
        maximizable: false,
        hasShadow: true,
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: OVERLAY_PRELOAD_WEBPACK_ENTRY,
          backgroundThrottling: false
        }
      });

      // Configure for macOS
      if (process.platform === 'darwin') {
        speakerNotesWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        
        try {
          const win = speakerNotesWindow as any;
          
          // CONDITIONAL: Hide Speaker Notes from screen recordings (unless demo mode)
          const shouldHideNotes = !demoSettings?.showSpeakerNotesInRecording;
          if (win.setContentProtection && shouldHideNotes) {
            win.setContentProtection(true);
            console.log('🔒 Speaker Notes HIDDEN from screen capture');
          } else if (demoSettings?.showSpeakerNotesInRecording) {
            console.log('📺 Speaker Notes VISIBLE in screen capture (demo mode)');
          }
          
          if (win.setWindowLevel) {
            // Use floating window level for easy access but not too intrusive
            win.setWindowLevel(8); // kCGFloatingWindowLevel
          }
        } catch (error) {
          console.warn('⚠️ Could not configure Speaker Notes window:', error);
        }
      }

      await speakerNotesWindow.loadFile('src/overlay/speaker-notes.html');
      this.windows.set('speaker-notes', speakerNotesWindow);
      
      this.setupWindowEventHandlers(speakerNotesWindow, 'speaker-notes');
      speakerNotesWindow.show();
      
      return speakerNotesWindow;
    } catch (error) {
      console.error('❌ Failed to create Speaker Notes window:', error);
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
        // Bottom center of screen - get actual window size after content loads
        const [windowWidth, windowHeight] = window.getSize();
        
        // Ensure window stays within screen bounds - round to integers
        x = Math.round(Math.max(margin, Math.min((screenWidth - windowWidth) / 2, screenWidth - windowWidth - margin)));
        y = Math.round(Math.max(margin, Math.min(screenHeight - windowHeight - margin, screenHeight - windowHeight - margin)));
        
        console.log(`📍 Positioning overlay: screen(${screenWidth}x${screenHeight}) window(${windowWidth}x${windowHeight}) at (${x}, ${y})`);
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

  // Update webcam settings - resize window and update content
  updateWebcamPreviewSettings(size: 'small' | 'medium' | 'large'): void {
    const previewWindow = this.windows.get('webcam-preview');
    if (!previewWindow) {
      console.warn('⚠️ Cannot update webcam preview - window not found');
      return;
    }

    // Update internal state
    this.currentWebcamSize = size;

    // Get new window size
    const sizeConfig = WindowManager.WEBCAM_SIZES[size];
    const newWindowSize = sizeConfig.window;

    // Get current window position and center the new size
    const [currentX, currentY] = previewWindow.getPosition();
    const [currentWidth, currentHeight] = previewWindow.getSize();
    
    // Calculate new position to keep window centered during resize
    const newX = currentX + (currentWidth - newWindowSize) / 2;
    const newY = currentY + (currentHeight - newWindowSize) / 2;
    
    // Resize and reposition window
    previewWindow.setSize(newWindowSize, newWindowSize);
    previewWindow.setPosition(Math.round(newX), Math.round(newY));

    // Send size update to webcam content
    previewWindow.webContents.send('webcam-size-update', size);
    
    console.log(`📹 Resized webcam window: ${size} (${newWindowSize}x${newWindowSize})`);
  }

  private setupIPCHandlers(): void {
    // IPC handlers for renderer process communication
    ipcMain.handle('window-manager:create-recording-overlay', async (_, webcamSettings, demoSettings) => {
      console.log('🎛️ Received create-recording-overlay IPC call with settings:', webcamSettings);
      // Update current webcam settings if provided
      if (webcamSettings) {
        this.currentWebcamSize = webcamSettings.size || this.currentWebcamSize;
        this.currentWebcamShape = webcamSettings.shape || this.currentWebcamShape;
        console.log('🎛️ Updated webcam settings from renderer:', webcamSettings);
      }
      console.log('🎛️ About to call createRecordingOverlay()');
      await this.createRecordingOverlay(demoSettings);
      console.log('✅ createRecordingOverlay() completed successfully');
      return { success: true }; // Return serializable object instead of BrowserWindow
    });

    ipcMain.handle('window-manager:create-area-selector', async () => {
      await this.createAreaSelector();
      return { success: true };
    });

    ipcMain.handle('window-manager:create-webcam-preview', async () => {
      await this.createWebcamPreview();
      return { success: true }; // Return serializable object instead of BrowserWindow
    });

    ipcMain.handle('window-manager:create-recording-area-overlay', async (_, demoSettings) => {
      await this.createRecordingAreaOverlay(demoSettings);
      return { success: true };
    });

    ipcMain.handle('window-manager:create-speaker-notes', async (_, demoSettings) => {
      await this.createSpeakerNotes(demoSettings);
      return { success: true };
    });

    ipcMain.handle('window-manager:has-webcam-preview', () => {
      return { exists: this.hasWindow('webcam-preview') };
    });

    ipcMain.handle('window-manager:has-speaker-notes', () => {
      return { exists: this.hasWindow('speaker-notes') };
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

    ipcMain.on('window-manager:close-area-selector', () => {
      this.closeAreaSelector();
    });

    ipcMain.on('window-manager:close-all-overlays', () => {
      this.closeAllOverlays();
    });

    ipcMain.on('window-manager:show-recording-area-overlay', () => {
      this.showRecordingAreaOverlay();
    });

    ipcMain.on('window-manager:hide-recording-area-overlay', () => {
      this.hideRecordingAreaOverlay();
    });

    ipcMain.on('window-manager:update-recording-area-overlay', (event, area: RecordingArea) => {
      this.updateRecordingAreaOverlay(area);
    });

    // 🔒 CORRUPTION FIX: Recording started notification
    ipcMain.on('window-manager:recording-started', () => {
      console.log('📡 Recording started notification received - notifying overlay');
      this.broadcastToRenderer('recording-started');
    });

    // Area selection results
    ipcMain.on('area-selector:selection-complete', (event, areaData) => {
      console.log('📐 Area selection completed in WindowManager:', areaData);
      console.log('🔍 Event sender info:', event.sender.id);
      console.log('🔍 This event came from the area selector window - checking if it opened properly');
      this.closeAreaSelector();
      // Forward to renderer process
      this.broadcastToRenderer('area-selector:selection-complete', areaData);
    });

    ipcMain.on('area-selector:cancelled', () => {
      console.log('❌ Area selection cancelled');
      this.closeAreaSelector();
      // Forward to renderer process
      this.broadcastToRenderer('area-selector:cancelled');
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

    ipcMain.on('webcam:change-size', (_event, size: 'small' | 'medium' | 'large') => {
      console.log(`📹 Webcam size change requested: ${size}`);
      this.currentWebcamSize = size;
      // Forward to renderer process  
      this.broadcastToRenderer('recording-controls:webcam-size-change', size);
      // Update the webcam window size
      this.updateWebcamPreviewSettings(this.currentWebcamSize);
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

    // Speaker Notes controls
    ipcMain.on('speaker-notes:content-changed', (event, data) => {
      this.saveSpeakerNotesContent(data);
    });

    ipcMain.on('speaker-notes:transparency-changed', (event, transparency) => {
      // Handle transparency updates if needed
    });

    ipcMain.on('speaker-notes:request-saved-content', (event) => {
      const content = this.loadSpeakerNotesContent();
      const speakerNotesWindow = this.windows.get('speaker-notes');
      if (speakerNotesWindow && !speakerNotesWindow.isDestroyed()) {
        speakerNotesWindow.webContents.send('speaker-notes:saved-content', content);
      }
    });

    ipcMain.on('speaker-notes:resize-start', (event, data) => {
      // Handle resize start if needed
    });

    ipcMain.on('speaker-notes:resize-delta', (event, data) => {
      const speakerNotesWindow = this.windows.get('speaker-notes');
      if (speakerNotesWindow && !speakerNotesWindow.isDestroyed()) {
        const [currentWidth, currentHeight] = speakerNotesWindow.getSize();
        const newWidth = Math.max(300, currentWidth + data.deltaX);
        const newHeight = Math.max(200, currentHeight + data.deltaY);
        speakerNotesWindow.setSize(newWidth, newHeight);
      }
    });

    ipcMain.on('speaker-notes:resize-end', (event) => {
      // Handle resize end if needed
    });

    ipcMain.on('window-manager:close-speaker-notes', () => {
      this.closeSpeakerNotes();
    });

    ipcMain.on('speaker-notes:close-requested', () => {
      this.closeSpeakerNotes();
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

  showRecordingAreaOverlay(): void {
    const overlayWindow = this.windows.get('recording-area-overlay');
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      try {
        console.log('📺 Showing recording area overlay');
        overlayWindow.show();
        
        // Send recording area data to overlay
        if (this.recordingArea) {
          overlayWindow.webContents.send('recording-area-overlay:update', {
            x: this.recordingArea.x,
            y: this.recordingArea.y,
            width: this.recordingArea.width,
            height: this.recordingArea.height,
            aspectRatio: this.recordingArea.aspectRatio || (this.recordingArea.width / this.recordingArea.height).toFixed(2)
          });
        }
        
        // Show overlay
        overlayWindow.webContents.send('recording-area-overlay:show');
      } catch (error) {
        console.warn('⚠️ Failed to show recording area overlay:', error);
      }
    }
  }

  hideRecordingAreaOverlay(): void {
    const overlayWindow = this.windows.get('recording-area-overlay');
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      try {
        console.log('📺 Hiding recording area overlay');
        overlayWindow.webContents.send('recording-area-overlay:hide');
        // Keep window open but hidden for reuse
      } catch (error) {
        console.warn('⚠️ Failed to hide recording area overlay:', error);
      }
    }
  }

  updateRecordingAreaOverlay(area: RecordingArea): void {
    const overlayWindow = this.windows.get('recording-area-overlay');
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      try {
        overlayWindow.webContents.send('recording-area-overlay:update', {
          x: area.x,
          y: area.y,
          width: area.width,
          height: area.height,
          aspectRatio: area.aspectRatio || (area.width / area.height).toFixed(2)
        });
      } catch (error) {
        console.warn('⚠️ Failed to update recording area overlay:', error);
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

  closeAreaSelector(): void {
    console.log('🚪 Closing area selector window');
    
    const selectorWindow = this.windows.get('area-selector');
    if (selectorWindow && !selectorWindow.isDestroyed()) {
      try {
        selectorWindow.close();
        this.windows.delete('area-selector');
        console.log('✅ Area selector window closed');
      } catch (error) {
        console.warn('⚠️ Error closing area selector window:', error);
      }
    }
  }

  closeSpeakerNotes(): void {
    const speakerNotesWindow = this.windows.get('speaker-notes');
    if (speakerNotesWindow && !speakerNotesWindow.isDestroyed()) {
      try {
        speakerNotesWindow.close();
        this.windows.delete('speaker-notes');
        this.broadcastToRenderer('speaker-notes:closed');
      } catch (error) {
        console.warn('⚠️ Error closing Speaker Notes window:', error);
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
    
    // If recording area overlay is already visible, update it with new coordinates
    const overlayWindow = this.windows.get('recording-area-overlay');
    if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
      try {
        console.log('📺 Updating visible recording area overlay with new coordinates');
        overlayWindow.webContents.send('recording-area-overlay:update', {
          x: area.x,
          y: area.y,
          width: area.width,
          height: area.height,
          aspectRatio: area.aspectRatio || (area.width / area.height).toFixed(2)
        });
      } catch (error) {
        console.warn('⚠️ Failed to update recording area overlay:', error);
      }
    }
  }

  getWindow(type: string): BrowserWindow | undefined {
    return this.windows.get(type);
  }

  hasWindow(type: string): boolean {
    const window = this.windows.get(type);
    return window != null && !window.isDestroyed();
  }

  // Speaker Notes content management
  private speakerNotesData: any = null;

  saveSpeakerNotesContent(data: any): void {
    this.speakerNotesData = {
      ...data,
      lastSaved: new Date().toISOString()
    };
  }

  loadSpeakerNotesContent(): any {
    return this.speakerNotesData;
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