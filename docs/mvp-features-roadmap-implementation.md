# ScreenRec Pro - Advanced Features Roadmap & Implementation Guide

## Executive Summary

Esta roadmap detalla la implementación de features avanzadas sobre la arquitectura sólida existente de ScreenRec Pro. Todas las funciones aprovechan el `ComposedRecordingService` actual y mantienen la filosofía de composición en tiempo real que ya funciona perfectamente.

**Timeline Total**: 6-8 semanas
**Arquitectura Base**: ComposedRecordingService + Canvas real-time composition
**Objetivo**: Convertir ScreenRec Pro en la herramienta más avanzada para content creators

---

## Phase 1: Webcam Styling System (Semanas 1-2)

### 🎯 Objetivo
Implementar sistema completo de máscaras, bordes y efectos para webcam, posicionando ScreenRec Pro como la herramienta más avanzada visualmente.

### Features Específicas
- ✅ Máscaras geométricas (círculo, cuadrado redondeado, hexágono, estrella)
- ✅ Sistema de bordes customizables (grosor, color, gradientes)
- ✅ Drop shadows con control completo
- ✅ Efectos adicionales (glow, inner shadow)
- ✅ Preview en tiempo real durante setup

### Implementación Técnica

#### 1.1 WebcamStyleService
```typescript
interface WebcamStyle {
  // Shape system
  shape: 'circle' | 'rounded-rect' | 'hexagon' | 'star' | 'custom';
  customPath?: Path2D; // Para formas custom
  
  // Border system
  border: {
    enabled: boolean;
    width: number;
    color: string;
    gradient?: {
      type: 'linear' | 'radial';
      colors: string[];
      stops: number[];
    };
  };
  
  // Shadow system
  shadow: {
    enabled: boolean;
    blur: number;
    offsetX: number;
    offsetY: number;
    color: string;
    inner: boolean; // Inner vs outer shadow
  };
  
  // Effects system
  effects: {
    glow?: { color: string; intensity: number };
    opacity: number;
    rotation: number; // Rotar webcam
  };
}

export class WebcamStyleService {
  applyStyle(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, style: WebcamStyle, bounds: Rectangle) {
    ctx.save();
    
    // 1. Setup shadow first (must be before path)
    if (style.shadow.enabled) {
      ctx.shadowColor = style.shadow.color;
      ctx.shadowBlur = style.shadow.blur;
      ctx.shadowOffsetX = style.shadow.offsetX;
      ctx.shadowOffsetY = style.shadow.offsetY;
    }
    
    // 2. Create clipping path for shape
    const path = this.createShapePath(style.shape, bounds);
    ctx.clip(path);
    
    // 3. Apply rotation if needed
    if (style.effects.rotation !== 0) {
      ctx.translate(bounds.centerX, bounds.centerY);
      ctx.rotate(style.effects.rotation * Math.PI / 180);
      ctx.translate(-bounds.centerX, -bounds.centerY);
    }
    
    // 4. Draw video with opacity
    ctx.globalAlpha = style.effects.opacity;
    ctx.drawImage(video, bounds.x, bounds.y, bounds.width, bounds.height);
    
    // 5. Draw border
    if (style.border.enabled) {
      this.drawBorder(ctx, path, style.border);
    }
    
    // 6. Apply glow effect if enabled
    if (style.effects.glow) {
      this.applyGlowEffect(ctx, path, style.effects.glow);
    }
    
    ctx.restore();
  }
  
  private createShapePath(shape: string, bounds: Rectangle): Path2D {
    const path = new Path2D();
    const { x, y, width, height, centerX, centerY } = bounds;
    
    switch (shape) {
      case 'circle':
        const radius = Math.min(width, height) / 2;
        path.arc(centerX, centerY, radius, 0, Math.PI * 2);
        break;
        
      case 'rounded-rect':
        const cornerRadius = Math.min(width, height) * 0.1;
        path.roundRect(x, y, width, height, cornerRadius);
        break;
        
      case 'hexagon':
        this.createHexagonPath(path, centerX, centerY, Math.min(width, height) / 2);
        break;
        
      case 'star':
        this.createStarPath(path, centerX, centerY, Math.min(width, height) / 2, 5);
        break;
    }
    
    return path;
  }
}
```

#### 1.2 Integración con ComposedRecordingService
```typescript
// Modificación mínima en ComposedRecordingService
export class ComposedRecordingService {
  private webcamStyleService = new WebcamStyleService();
  private currentWebcamStyle: WebcamStyle = DEFAULT_WEBCAM_STYLE;
  
  private composeFrame() {
    // Screen drawing (unchanged)
    this.drawScreenContent();
    
    // Enhanced webcam drawing
    if (this.webcamVideo && this.config.includeWebcam) {
      const webcamBounds = this.calculateWebcamBounds();
      this.webcamStyleService.applyStyle(
        this.ctx,
        this.webcamVideo,
        this.currentWebcamStyle,
        webcamBounds
      );
    }
    
    requestAnimationFrame(() => this.composeFrame());
  }
  
  // New method for real-time style updates
  updateWebcamStyle(style: WebcamStyle) {
    this.currentWebcamStyle = style;
    // No need to restart recording - changes apply immediately
  }
}
```

#### 1.3 UI Components
```typescript
// React component para style picker
const WebcamStylePicker = () => {
  const [style, setStyle] = useState<WebcamStyle>(DEFAULT_STYLE);
  
  return (
    <div className="webcam-style-picker">
      {/* Shape selector */}
      <ShapeSelector 
        value={style.shape} 
        onChange={(shape) => setStyle(prev => ({...prev, shape}))}
      />
      
      {/* Border controls */}
      <BorderControls 
        border={style.border}
        onChange={(border) => setStyle(prev => ({...prev, border}))}
      />
      
      {/* Shadow controls */}
      <ShadowControls 
        shadow={style.shadow}
        onChange={(shadow) => setStyle(prev => ({...prev, shadow}))}
      />
      
      {/* Live preview */}
      <WebcamPreview style={style} />
    </div>
  );
};
```

### Entregables Sprint 1
- ✅ WebcamStyleService con 5+ formas y efectos
- ✅ UI intuitiva para configuración de estilos
- ✅ Preview en tiempo real sin afectar grabación
- ✅ Presets predefinidos (Professional, Creative, Social Media)
- ✅ Export/import de estilos personalizados

---

## Phase 2: Area Selection & Custom Formats (Semanas 3-4)

### 🎯 Objetivo
Permitir grabación de sectores específicos del escritorio con formatos optimizados para redes sociales (cuadrado, vertical, custom aspect ratios).

### Features Específicas
- ✅ Selector visual de área con drag & resize
- ✅ Presets de formato (Instagram 1:1, Stories 9:16, YouTube 16:9, custom)
- ✅ Grid overlay para alineación precisa
- ✅ Zoom digital dentro del área seleccionada
- ✅ Preview del área en tiempo real

### Implementación Técnica

#### 2.1 AreaSelectionService
```typescript
interface RecordingArea {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio: AspectRatio;
  zoom: number; // 1.0 = no zoom, 2.0 = 200%
  panX: number; // Pan offset para zoom
  panY: number;
}

type AspectRatio = '1:1' | '9:16' | '16:9' | '4:3' | '21:9' | 'custom';

export class AreaSelectionService {
  private screenDimensions: { width: number; height: number };
  private currentArea: RecordingArea;
  
  createAreaFromAspectRatio(aspectRatio: AspectRatio, centerPoint?: Point): RecordingArea {
    const { width: screenW, height: screenH } = this.screenDimensions;
    
    let width, height;
    
    switch (aspectRatio) {
      case '1:1': // Instagram post
        const squareSize = Math.min(screenW, screenH) * 0.6;
        width = height = squareSize;
        break;
        
      case '9:16': // Instagram Stories, TikTok
        height = screenH * 0.8;
        width = height * (9/16);
        break;
        
      case '16:9': // YouTube, standard
        width = screenW * 0.8;
        height = width * (9/16);
        break;
        
      case '21:9': // Ultrawide
        width = screenW * 0.9;
        height = width * (9/21);
        break;
        
      case 'custom':
        // User-defined dimensions
        width = screenW * 0.5;
        height = screenH * 0.5;
        break;
    }
    
    return {
      x: centerPoint?.x || (screenW - width) / 2,
      y: centerPoint?.y || (screenH - height) / 2,
      width,
      height,
      aspectRatio,
      zoom: 1.0,
      panX: 0,
      panY: 0
    };
  }
  
  validateArea(area: RecordingArea): boolean {
    const { width: screenW, height: screenH } = this.screenDimensions;
    
    return area.x >= 0 && 
           area.y >= 0 && 
           area.x + area.width <= screenW && 
           area.y + area.height <= screenH &&
           area.width > 100 && 
           area.height > 100; // Minimum size
  }
  
  applyZoomAndPan(area: RecordingArea): RecordingArea {
    if (area.zoom === 1.0 && area.panX === 0 && area.panY === 0) {
      return area;
    }
    
    // Calculate zoomed dimensions
    const zoomedWidth = area.width / area.zoom;
    const zoomedHeight = area.height / area.zoom;
    
    // Apply pan offset
    const sourceX = area.x + area.panX;
    const sourceY = area.y + area.panY;
    
    return {
      ...area,
      x: sourceX,
      y: sourceY,
      width: zoomedWidth,
      height: zoomedHeight
    };
  }
}
```

#### 2.2 Visual Area Selector (React Component)
```typescript
const AreaSelector = ({ onAreaChange }: { onAreaChange: (area: RecordingArea) => void }) => {
  const [area, setArea] = useState<RecordingArea>(DEFAULT_AREA);
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<'move' | 'resize-tl' | 'resize-br'>('move');
  
  return (
    <div className="area-selector-overlay">
      {/* Screen preview */}
      <div className="screen-preview">
        {/* Grid overlay for alignment */}
        <GridOverlay visible={true} />
        
        {/* Selection rectangle */}
        <div 
          className="selection-rect"
          style={{
            left: area.x,
            top: area.y,
            width: area.width,
            height: area.height
          }}
          onMouseDown={handleDragStart}
        >
          {/* Resize handles */}
          <div className="resize-handle top-left" />
          <div className="resize-handle top-right" />
          <div className="resize-handle bottom-left" />
          <div className="resize-handle bottom-right" />
          
          {/* Area info overlay */}
          <div className="area-info">
            {area.width}×{area.height} ({area.aspectRatio})
          </div>
        </div>
        
        {/* Dimmed overlay outside selection */}
        <div className="outside-overlay" />
      </div>
      
      {/* Preset buttons */}
      <div className="format-presets">
        {ASPECT_RATIO_PRESETS.map(preset => (
          <button 
            key={preset.ratio}
            onClick={() => applyPreset(preset)}
            className={area.aspectRatio === preset.ratio ? 'active' : ''}
          >
            {preset.name}
          </button>
        ))}
      </div>
      
      {/* Zoom controls */}
      <div className="zoom-controls">
        <input 
          type="range" 
          min="1" 
          max="3" 
          step="0.1"
          value={area.zoom}
          onChange={(e) => updateZoom(parseFloat(e.target.value))}
        />
        <span>{Math.round(area.zoom * 100)}%</span>
      </div>
    </div>
  );
};
```

#### 2.3 Integración con ComposedRecordingService
```typescript
export class ComposedRecordingService {
  private recordingArea: RecordingArea | null = null;
  
  private composeFrame() {
    // Draw screen content with area cropping
    if (this.recordingArea) {
      this.drawScreenArea(this.recordingArea);
    } else {
      this.drawScreenContent(); // Full screen fallback
    }
    
    // Webcam drawing (unchanged)
    this.drawWebcamWithStyle();
    
    requestAnimationFrame(() => this.composeFrame());
  }
  
  private drawScreenArea(area: RecordingArea) {
    // Apply zoom and pan transformations
    const sourceArea = this.areaSelectionService.applyZoomAndPan(area);
    
    // Draw cropped screen content to full canvas
    this.ctx.drawImage(
      this.screenVideo,
      sourceArea.x, sourceArea.y, sourceArea.width, sourceArea.height, // Source
      0, 0, this.canvas.width, this.canvas.height // Destination (full canvas)
    );
  }
  
  setRecordingArea(area: RecordingArea) {
    this.recordingArea = area;
    
    // Update canvas dimensions to match area aspect ratio
    const canvasAspectRatio = area.width / area.height;
    this.updateCanvasDimensions(canvasAspectRatio);
  }
}
```

### Entregables Sprint 2
- ✅ AreaSelectionService con validación y presets
- ✅ UI visual para selección con drag & resize
- ✅ Soporte para formatos sociales (1:1, 9:16, etc.)
- ✅ Zoom digital dentro del área seleccionada
- ✅ Grid overlay para alineación precisa

---

## Phase 3: Recording Overlay Controls (Semanas 5-6)

### 🎯 Objetivo
Sistema de controles flotantes durante grabación para ajustes en tiempo real sin interrumpir el flujo de trabajo.

### Features Específicas
- ✅ Floating overlay window durante grabación
- ✅ Audio controls (mute system/mic, niveles en tiempo real)
- ✅ Webcam position drag & drop durante grabación
- ✅ Layout switching on-the-fly
- ✅ Recording timer y controles básicos
- ✅ Hotkeys globales para todas las funciones

### Implementación Técnica

#### 3.1 RecordingOverlayService
```typescript
interface OverlayControls {
  // Audio controls
  audio: {
    systemMuted: boolean;
    micMuted: boolean;
    systemLevel: number; // 0-1
    micLevel: number; // 0-1
    realTimeMeters: boolean;
  };
  
  // Webcam controls
  webcam: {
    position: WebcamPosition;
    draggable: boolean;
    size: number; // Scale factor
    visible: boolean;
  };
  
  // Layout controls
  layout: {
    current: LayoutPreset;
    available: LayoutPreset[];
    customPositions: CustomPosition[];
  };
  
  // Recording controls
  recording: {
    elapsed: number;
    paused: boolean;
    fileSize: number;
    fps: number;
    quality: string;
  };
}

export class RecordingOverlayService {
  private overlayWindow: BrowserWindow;
  private composedService: ComposedRecordingService;
  private hotkeysRegistered = false;
  
  async createOverlay(): Promise<void> {
    this.overlayWindow = new BrowserWindow({
      width: 320,
      height: 480,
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
    
    // Position overlay in corner
    const { screen } = require('electron');
    const displays = screen.getAllDisplays();
    const primaryDisplay = displays[0];
    
    this.overlayWindow.setPosition(
      primaryDisplay.workAreaSize.width - 340,
      primaryDisplay.workAreaSize.height - 500
    );
    
    await this.overlayWindow.loadFile('overlay.html');
    
    // Setup IPC communication
    this.setupIPC();
    
    // Register global hotkeys
    this.registerGlobalHotkeys();
  }
  
  private setupIPC() {
    // Audio control updates
    ipcMain.on('overlay:audio-update', (event, audioConfig) => {
      this.updateAudioLevels(audioConfig);
    });
    
    // Webcam position updates
    ipcMain.on('overlay:webcam-move', (event, position) => {
      this.updateWebcamPosition(position);
    });
    
    // Layout switching
    ipcMain.on('overlay:layout-change', (event, layout) => {
      this.switchLayout(layout);
    });
  }
  
  private registerGlobalHotkeys() {
    const { globalShortcut } = require('electron');
    
    // Toggle system audio
    globalShortcut.register('CommandOrControl+Shift+A', () => {
      this.toggleSystemAudio();
    });
    
    // Toggle microphone
    globalShortcut.register('CommandOrControl+Shift+M', () => {
      this.toggleMicrophone();
    });
    
    // Move webcam position
    globalShortcut.register('CommandOrControl+Shift+W', () => {
      this.cycleWebcamPosition();
    });
    
    // Pause/Resume recording
    globalShortcut.register('CommandOrControl+Shift+P', () => {
      this.togglePauseResume();
    });
    
    this.hotkeysRegistered = true;
  }
  
  updateAudioLevels(config: AudioConfig) {
    if (this.composedService.systemGain) {
      this.composedService.systemGain.gain.value = config.systemMuted ? 0 : config.systemLevel;
    }
    
    if (this.composedService.micGain) {
      this.composedService.micGain.gain.value = config.micMuted ? 0 : config.micLevel;
    }
    
    // Send confirmation back to overlay
    this.overlayWindow.webContents.send('audio-updated', config);
  }
  
  updateWebcamPosition(position: WebcamPosition) {
    this.composedService.updateWebcamPosition(position);
    this.overlayWindow.webContents.send('webcam-position-updated', position);
  }
  
  // Real-time audio level monitoring
  private startAudioMonitoring() {
    const analyserSystem = this.composedService.audioContext.createAnalyser();
    const analyserMic = this.composedService.audioContext.createAnalyser();
    
    // Connect analysers to audio streams
    this.composedService.systemSource.connect(analyserSystem);
    this.composedService.micSource.connect(analyserMic);
    
    const updateLevels = () => {
      const systemLevel = this.getAudioLevel(analyserSystem);
      const micLevel = this.getAudioLevel(analyserMic);
      
      // Send levels to overlay for real-time meters
      this.overlayWindow.webContents.send('audio-levels', {
        system: systemLevel,
        mic: micLevel
      });
      
      if (this.recording) {
        requestAnimationFrame(updateLevels);
      }
    };
    
    updateLevels();
  }
}
```

#### 3.2 Overlay UI (React Components)
```typescript
// Main overlay component
const RecordingOverlay = () => {
  const [controls, setControls] = useState<OverlayControls>(DEFAULT_CONTROLS);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  
  return (
    <div className="recording-overlay">
      {/* Header with timer */}
      <div className="overlay-header">
        <div className="recording-timer">
          <div className="rec-indicator" />
          {formatTime(elapsed)}
        </div>
        <div className="recording-quality">
          {controls.recording.quality} • {controls.recording.fps}fps
        </div>
      </div>
      
      {/* Audio Controls Section */}
      <div className="audio-controls">
        <AudioMixerControls 
          config={controls.audio}
          onChange={(audio) => updateControls({audio})}
        />
        <RealTimeAudioMeters 
          systemLevel={controls.audio.systemLevel}
          micLevel={controls.audio.micLevel}
        />
      </div>
      
      {/* Webcam Controls Section */}
      <div className="webcam-controls">
        <WebcamPositionControl 
          position={controls.webcam.position}
          onPositionChange={(position) => updateWebcamPosition(position)}
        />
        <WebcamSizeSlider 
          size={controls.webcam.size}
          onChange={(size) => updateWebcamSize(size)}
        />
      </div>
      
      {/* Layout Controls */}
      <div className="layout-controls">
        <LayoutPresets 
          current={controls.layout.current}
          available={controls.layout.available}
          onChange={(layout) => switchLayout(layout)}
        />
      </div>
      
      {/* Recording Controls */}
      <div className="recording-controls">
        <button onClick={togglePause} className={controls.recording.paused ? 'play' : 'pause'}>
          {controls.recording.paused ? <Play /> : <Pause />}
        </button>
        <button onClick={stopRecording} className="stop">
          <Square />
        </button>
      </div>
    </div>
  );
};

// Audio mixer component with real-time controls
const AudioMixerControls = ({ config, onChange }) => {
  return (
    <div className="audio-mixer">
      <div className="audio-channel">
        <label>System Audio</label>
        <button 
          className={`mute-btn ${config.systemMuted ? 'muted' : ''}`}
          onClick={() => onChange({...config, systemMuted: !config.systemMuted})}
        >
          {config.systemMuted ? <VolumeX /> : <Volume2 />}
        </button>
        <input 
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={config.systemLevel}
          onChange={(e) => onChange({...config, systemLevel: parseFloat(e.target.value)})}
          disabled={config.systemMuted}
        />
      </div>
      
      <div className="audio-channel">
        <label>Microphone</label>
        <button 
          className={`mute-btn ${config.micMuted ? 'muted' : ''}`}
          onClick={() => onChange({...config, micMuted: !config.micMuted})}
        >
          {config.micMuted ? <MicOff /> : <Mic />}
        </button>
        <input 
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={config.micLevel}
          onChange={(e) => onChange({...config, micLevel: parseFloat(e.target.value)})}
          disabled={config.micMuted}
        />
      </div>
    </div>
  );
};
```

#### 3.3 Drag & Drop Webcam Durante Grabación
```typescript
// Extension del ComposedRecordingService
export class ComposedRecordingService {
  private webcamDragEnabled = false;
  private dragOffset = { x: 0, y: 0 };
  
  enableWebcamDrag(enabled: boolean) {
    this.webcamDragEnabled = enabled;
    
    if (enabled) {
      // Add mouse event listeners to canvas
      this.canvas.addEventListener('mousedown', this.onWebcamDragStart.bind(this));
      this.canvas.addEventListener('mousemove', this.onWebcamDragMove.bind(this));
      this.canvas.addEventListener('mouseup', this.onWebcamDragEnd.bind(this));
    } else {
      // Remove listeners
      this.canvas.removeEventListener('mousedown', this.onWebcamDragStart.bind(this));
      this.canvas.removeEventListener('mousemove', this.onWebcamDragMove.bind(this));
      this.canvas.removeEventListener('mouseup', this.onWebcamDragEnd.bind(this));
    }
  }
  
  private onWebcamDragStart(event: MouseEvent) {
    const webcamBounds = this.calculateWebcamBounds();
    const mouseX = event.offsetX;
    const mouseY = event.offsetY;
    
    // Check if click is within webcam area
    if (this.isPointInWebcam(mouseX, mouseY, webcamBounds)) {
      this.isDraggingWebcam = true;
      this.dragOffset = {
        x: mouseX - webcamBounds.x,
        y: mouseY - webcamBounds.y
      };
      
      // Change cursor
      this.canvas.style.cursor = 'grabbing';
    }
  }
  
  private onWebcamDragMove(event: MouseEvent) {
    if (this.isDraggingWebcam) {
      const newX = event.offsetX - this.dragOffset.x;
      const newY = event.offsetY - this.dragOffset.y;
      
      // Update webcam position in real-time
      this.updateWebcamPosition({ x: newX, y: newY });
      
      // Notify overlay of position change
      this.overlayService?.webcamPositionChanged({ x: newX, y: newY });
    }
  }
}
```

### Entregables Sprint 3
- ✅ Floating overlay window con todos los controles
- ✅ Audio mixing en tiempo real con meters visuales
- ✅ Drag & drop de webcam durante grabación
- ✅ Hotkeys globales para controles rápidos
- ✅ Layout switching sin interrumpir grabación

---

## Phase 4: Polish & Advanced Features (Semanas 7-8)

### 🎯 Objetivo
Pulir la experiencia de usuario y agregar features que posicionen ScreenRec Pro como herramienta premium para content creators.

### Features Adicionales
- ✅ Template system para configuraciones rápidas
- ✅ Batch operations y file management
- ✅ Advanced export options (múltiples formatos)
- ✅ Performance monitoring y optimization
- ✅ Accessibility features

### Implementación Rápida

#### 4.1 Template System
```typescript
interface RecordingTemplate {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  
  // All settings bundled
  videoQuality: VideoQuality;
  recordingArea?: RecordingArea;
  webcamStyle: WebcamStyle;
  audioConfig: AudioConfig;
  layoutPreset: LayoutPreset;
  
  // Metadata
  createdAt: Date;
  usageCount: number;
  category: 'professional' | 'social-media' | 'gaming' | 'education';
}

export class TemplateService {
  private templates = new Map<string, RecordingTemplate>();
  
  // Built-in templates
  private createBuiltInTemplates() {
    return [
      {
        id: 'professional-presentation',
        name: 'Professional Presentation',
        category: 'professional',
        videoQuality: '1080p',
        webcamStyle: { shape: 'rounded-rect', border: { enabled: true, color: '#2563eb' } },
        recordingArea: { aspectRatio: '16:9' },
        audioConfig: { systemLevel: 0.8, micLevel: 1.0 }
      },
      {
        id: 'instagram-square',
        name: 'Instagram Post',
        category: 'social-media', 
        videoQuality: '1080p',
        webcamStyle: { shape: 'circle', effects: { glow: { color: '#ff6b6b', intensity: 0.3 } } },
        recordingArea: { aspectRatio: '1:1' }
      },
      {
        id: 'tiktok-vertical',
        name: 'TikTok/Stories',
        category: 'social-media',
        videoQuality: '1080p',
        webcamStyle: { shape: 'circle', border: { enabled: false } },
        recordingArea: { aspectRatio: '9:16' }
      }
    ];
  }
  
  applyTemplate(templateId: string): void {
    const template = this.templates.get(templateId);
    if (!template) return;
    
    // Apply all settings in one go
    this.composedService.updateConfiguration({
      quality: template.videoQuality,
      recordingArea: template.recordingArea,
      webcamStyle: template.webcamStyle,
      audioConfig: template.audioConfig
    });
    
    // Track usage
    template.usageCount++;
  }
}
```

#### 4.2 Performance