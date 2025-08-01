# ScreenRec Pro - Fresh Rebuild Architecture Plan

**Version**: 1.0  
**Date**: January 31, 2025  
**Objective**: Design a modular, plugin-first architecture for clean rebuild

---

## 🎯 **Rebuild Rationale**

### **Why Rebuild vs Refactor**
- **Current build time**: 8-9 days (proven velocity)
- **Refactor estimate**: 4-6 weeks (3-4x slower)
- **Coupling issues**: Webcam disable incident revealed tight dependencies
- **Knowledge advantage**: We have working solutions for all complex problems

### **Success Criteria**
```typescript
// This should work without breaking anything:
pluginManager.disable('webcam');
pluginManager.disable('area-selection');
// → App still records fullscreen perfectly
```

---

## 🏗️ **Core Architecture Principles**

### **1. Plugin-First Design**
Every feature is an optional plugin that can be cleanly enabled/disabled.

```typescript
interface RecordingPlugin {
  id: string;
  name: string;
  version: string;
  optional: boolean;
  dependencies: string[];
  
  initialize(context: PluginContext): Promise<boolean>;
  start(session: RecordingSession): Promise<void>;
  stop(): Promise<void>;
  cleanup(): Promise<void>;
}
```

### **2. Event-Driven Communication**
Plugins communicate through events, never direct dependencies.

```typescript
// Instead of: webcamService.getStream() 
// Use: eventBus.emit('webcam:stream-requested')
//      eventBus.on('webcam:stream-ready', callback)
```

### **3. Configuration-Driven Behavior**
Everything controlled by configuration, no hardcoded feature flags.

```typescript
const config = {
  plugins: {
    enabled: ['screen-capture', 'audio-mixer', 'file-manager'],
    disabled: ['webcam', 'area-selection'] // Clean disable
  }
};
```

---

## 🧩 **Plugin Architecture**

### **Core Plugins (Always Enabled)**

#### **1. Screen Capture Plugin**
```typescript
class ScreenCapturePlugin implements RecordingPlugin {
  id = 'screen-capture';
  optional = false; // Core functionality
  
  // Reference: src/renderer/services/CaptureService.ts (getScreenStream)
  // Working solution: desktopCapturer.getSources() 
}
```

#### **2. Audio Mixer Plugin**
```typescript
class AudioMixerPlugin implements RecordingPlugin {
  id = 'audio-mixer';
  optional = false;
  
  // Reference: src/renderer/services/ComposedRecordingService.ts (setupAudioProcessing)
  // Working solution: AudioContext with system + mic mixing at 80%/100%
}
```

#### **3. File Manager Plugin**
```typescript
class FileManagerPlugin implements RecordingPlugin {
  id = 'file-manager';
  optional = false;
  
  // Reference: src/main/main.ts (getVideoSavePaths)
  // Working solution: Auto-save to ~/Documents/screen-rec videos/ structure
}
```

### **Optional Plugins (Can Be Disabled)**

#### **4. Webcam Plugin**
```typescript
class WebcamPlugin implements RecordingPlugin {
  id = 'webcam';
  optional = true;
  dependencies = ['screen-capture'];
  
  // Reference: src/renderer/components/WebcamControls.tsx
  // Working solution: Draggable floating window with permissions
  
  async initialize() {
    // Only initialize if plugin is enabled
    if (!this.enabled) return true;
    
    // Request permissions
    const granted = await this.requestPermissions();
    return granted;
  }
}
```

#### **5. Area Selection Plugin**
```typescript
class AreaSelectionPlugin implements RecordingPlugin {
  id = 'area-selection';
  optional = true;
  dependencies = ['screen-capture'];
  
  // Reference: src/renderer/components/SourceSelector.tsx (custom area)
  // Working solution: Visual overlay with coordinate detection
}
```

#### **6. Video Processing Plugin**
```typescript
class VideoProcessingPlugin implements RecordingPlugin {
  id = 'video-processing';
  optional = true;
  dependencies = ['area-selection'];
  
  // Reference: src/renderer/services/VideoProcessor.ts + FFmpegProcessor.ts
  // Working solution: Background FFmpeg cropping with progress tracking
}
```

#### **7. Speaker Notes Plugin** ⭐ *NEW*
```typescript
class SpeakerNotesPlugin implements RecordingPlugin {
  id = 'speaker-notes';
  optional = true;
  dependencies = [];
  
  // Reference: src/overlay/speaker-notes.html + WindowManager speaker notes methods
  // Working solution: Content-protected floating window with rich text editing
  
  async initialize(context: PluginContext) {
    // Only initialize if plugin is enabled
    if (!context.config.plugins.speakerNotes.enabled) {
      return true; // Skip gracefully
    }
    
    // Create floating notes window with content protection
    await this.createNotesWindow();
    return true;
  }
  
  async start(session: RecordingSession) {
    // Show window during recording if enabled
    if (this.enabled && this.notesWindow) {
      this.notesWindow.show();
    }
  }
  
  async stop() {
    // Auto-save content and optionally hide window
    if (this.notesWindow) {
      await this.saveContent();
    }
  }
  
  async cleanup() {
    // Save content and close window
    if (this.notesWindow) {
      await this.saveContent();
      this.notesWindow.close();
    }
  }
}
```

---

## 🔧 **Technical Implementation Plan**

### **Phase 1: Core Foundation (Days 1-2)**

#### **Plugin Manager System**
```typescript
class PluginManager {
  private plugins = new Map<string, RecordingPlugin>();
  private eventBus = new EventEmitter();
  private config: AppConfig;
  
  async loadPlugin(plugin: RecordingPlugin): Promise<boolean> {
    // Check dependencies
    if (!this.areDependenciesMet(plugin)) {
      throw new Error(`Dependencies not met for ${plugin.id}`);
    }
    
    // Initialize plugin
    const success = await plugin.initialize(this.createContext());
    if (success) {
      this.plugins.set(plugin.id, plugin);
      this.eventBus.emit('plugin:loaded', plugin.id);
    }
    
    return success;
  }
  
  disablePlugin(pluginId: string): void {
    const plugin = this.plugins.get(pluginId);
    if (plugin && plugin.optional) {
      plugin.cleanup();
      this.plugins.delete(pluginId);
      this.eventBus.emit('plugin:disabled', pluginId);
    }
  }
}
```

#### **Event Bus System**
```typescript
// Centralized communication
class RecordingEventBus extends EventEmitter {
  // Standard events
  static RECORDING_START = 'recording:start';
  static RECORDING_STOP = 'recording:stop';
  static WEBCAM_READY = 'webcam:ready';
  static AREA_SELECTED = 'area:selected';
  static PROCESSING_COMPLETE = 'processing:complete';
}
```

### **Phase 2: Core Plugins (Days 3-4)**

#### **Screen Capture Implementation**
```typescript
// Reference: Current working implementation
// src/renderer/services/CaptureService.ts - getScreenStream()

class ScreenCapturePlugin {
  async start(session: RecordingSession) {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 300, height: 200 }
    });
    
    // Use existing proven logic
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: session.sourceId
        }
      }
    });
    
    this.eventBus.emit('screen:ready', { stream });
  }
}
```

#### **Audio Mixer Implementation**
```typescript
// Reference: ComposedRecordingService.ts - setupAudioProcessing()
class AudioMixerPlugin {
  private audioContext: AudioContext;
  private mixedStream: MediaStream;
  
  async setupMixing() {
    // Use proven mixing ratios
    const systemGain = 0.8;  // 80% system audio
    const micGain = 1.0;     // 100% microphone
    
    // Apply existing working solution
  }
}
```

### **Phase 3: Optional Plugins (Days 5-6)**

#### **Webcam Plugin Implementation**
```typescript
// Reference: WebcamControls.tsx + WindowManager.ts
class WebcamPlugin {
  private previewWindow: BrowserWindow;
  
  async initialize(context: PluginContext) {
    // Only run if enabled in config
    if (!context.config.plugins.webcam.enabled) {
      return true; // Skip gracefully
    }
    
    // Use existing permission system
    const granted = await this.requestPermissions();
    if (!granted) return false;
    
    // Create floating window (existing working solution)
    await this.createFloatingWindow();
    
    return true;
  }
  
  private async createFloatingWindow() {
    // Reference: WindowManager.ts - createWebcamPreview()
    const margin = 24;
    const topRightX = workArea.x + workArea.width - windowSize - margin;
    const topRightY = workArea.y + margin;
    
    // Use existing proven implementation
  }
}
```

### **Phase 4: Integration & Polish (Days 7-8)**

#### **Recording Orchestrator**
```typescript
class RecordingOrchestrator {
  constructor(
    private pluginManager: PluginManager,
    private eventBus: RecordingEventBus
  ) {}
  
  async startRecording(source: DesktopSource, area?: Area) {
    const session = new RecordingSession(source, area);
    
    // Start all enabled plugins
    const enabledPlugins = this.pluginManager.getEnabledPlugins();
    
    for (const plugin of enabledPlugins) {
      try {
        await plugin.start(session);
      } catch (error) {
        if (!plugin.optional) {
          throw error; // Core plugin failure = stop
        }
        // Optional plugin failure = continue without it
        console.warn(`Optional plugin ${plugin.id} failed:`, error);
      }
    }
    
    this.eventBus.emit('recording:started', { session });
  }
}
```

---

## 📁 **File Structure**

```
src/
├── core/
│   ├── PluginManager.ts          # Plugin system core
│   ├── EventBus.ts              # Event communication
│   ├── RecordingOrchestrator.ts  # Main coordinator
│   └── types/
│       ├── Plugin.ts             # Plugin interfaces
│       └── Recording.ts          # Recording types
├── plugins/
│   ├── screen-capture/
│   │   ├── ScreenCapturePlugin.ts
│   │   └── index.ts
│   ├── audio-mixer/
│   │   ├── AudioMixerPlugin.ts
│   │   └── index.ts
│   ├── webcam/                   # Optional
│   │   ├── WebcamPlugin.ts
│   │   ├── FloatingWindow.ts
│   │   └── index.ts
│   ├── area-selection/           # Optional
│   │   ├── AreaSelectionPlugin.ts
│   │   └── index.ts
│   └── video-processing/         # Optional
│       ├── VideoProcessingPlugin.ts
│       ├── FFmpegProcessor.ts    # Migrate existing
│       └── index.ts
├── ui/
│   ├── components/
│   │   ├── RecordingInterface.tsx
│   │   ├── PluginSettings.tsx
│   │   └── StatusIndicator.tsx
│   └── hooks/
│       ├── useRecording.ts       # Clean interface
│       └── usePlugins.ts
└── config/
    ├── AppConfig.ts              # Plugin configuration
    └── defaults.ts               # Default plugin setup
```

---

## 🔄 **Migration Strategy**

### **What to Reuse (Copy & Adapt)**

#### **1. Core Algorithms (Proven Solutions)**
```typescript
// These work perfectly - adapt to plugin pattern:

- desktopCapturer.getSources() logic         → ScreenCapturePlugin
- AudioContext mixing (80%/100% ratios)      → AudioMixerPlugin  
- FFmpeg processing pipeline                 → VideoProcessingPlugin
- macOS permission handling                  → WebcamPlugin
- Auto-save directory structure              → FileManagerPlugin
- Floating window positioning                → WebcamPlugin
- Content-protected floating windows         → SpeakerNotesPlugin ⭐ NEW
- Rich text editor with auto-save            → SpeakerNotesPlugin ⭐ NEW
```

#### **2. Complex Integrations**
```typescript
// Don't reinvent these:

- FFmpeg binary detection & validation       → Copy from FFmpegProcessor.ts
- macOS code signing & permissions          → Copy from main.ts
- Audio level monitoring & visualization     → Copy from ComposedRecordingService.ts
- Retina display scaling calculations        → Copy from VideoProcessor.ts
```

#### **3. Performance Optimizations**
```typescript
// Hard-won performance lessons:

- Post-processing architecture (30% CPU)     → Core recording strategy
- Hardware-accelerated H.264 encoding       → FFmpeg configuration
- Canvas composition optimizations          → Screen capture setup
- Background processing without UI blocking  → VideoProcessingPlugin
```

### **What to Redesign (Clean Slate)**

#### **1. Service Dependencies**
```typescript
// Current: Tight coupling
ComposedRecordingService → CaptureService → WindowManager

// New: Event-driven
ScreenCapturePlugin.emit('stream:ready')
WebcamPlugin.on('stream:ready', callback)
```

#### **2. State Management**
```typescript
// Current: Scattered state
useAppStore + component state + service state

// New: Centralized plugin state
PluginStateManager {
  getPluginState(pluginId): PluginState
  updatePluginState(pluginId, updates): void
}
```

#### **3. Error Handling**
```typescript
// Current: Mixed error strategies
try/catch + error state + console.error

// New: Plugin-aware error handling
PluginErrorManager {
  handlePluginError(pluginId, error, fallback?)
  gracefulDegrade(pluginId)
}
```

---

## 🎯 **Development Checkpoints**

### **Day 2 Checkpoint: Foundation**
**Test**: Can load and unload plugins without errors
```typescript
pluginManager.loadPlugin(new ScreenCapturePlugin());
pluginManager.loadPlugin(new WebcamPlugin());
pluginManager.disablePlugin('webcam'); // Should work cleanly
```

### **Day 4 Checkpoint: Core Recording**
**Test**: Can record fullscreen with just core plugins
```typescript
// Webcam disabled, should still record perfectly
config.plugins.enabled = ['screen-capture', 'audio-mixer', 'file-manager'];
// Result: Clean fullscreen recording with audio
```

### **Day 6 Checkpoint: Full Feature Set**
**Test**: All current features working in modular form
```typescript
// Enable everything, should match current functionality
config.plugins.enabled = ['screen-capture', 'audio-mixer', 'webcam', 'area-selection', 'video-processing', 'speaker-notes'];
// Result: Feature parity with current build + Speaker Notes
```

### **Day 8 Checkpoint: Polish & Resilience**
**Test**: Plugin failures handled gracefully
```typescript
// Simulate webcam permission denied
// Should continue with screen-only recording
// User gets clear feedback about disabled features
```

---

## ⚡ **Quick Wins & Risk Mitigation**

### **Quick Wins**
1. **Start with working code**: Copy proven algorithms first
2. **Plugin template**: Create template for consistent plugin structure
3. **Configuration UI**: Build plugin enable/disable interface early
4. **Event logging**: Comprehensive event logging for debugging

### **Risk Mitigation**
1. **Feature parity checklist**: Ensure no functionality is lost
2. **Performance benchmarks**: Match current 30% CPU performance
3. **Fallback strategies**: Graceful degradation for each plugin
4. **User feedback**: Clear indicators when features are disabled

---

## 🚀 **Success Metrics**

### **Technical Success**
- ✅ Any plugin can be disabled without affecting others
- ✅ Performance matches or exceeds current build (≤30% CPU)
- ✅ All current features work in modular form
- ✅ Clean separation of concerns

### **Development Success** 
- ✅ 8-day timeline achieved
- ✅ No major blockers or architectural dead ends
- ✅ Easy to add new plugins in future
- ✅ Maintainable, understandable codebase

### **User Experience Success**
- ✅ Feature parity with current build
- ✅ Same or better performance
- ✅ Graceful handling of disabled features
- ✅ Clear feedback about plugin status

---

## 📝 **Speaker Notes Plugin - Implementation Learnings** ⭐ *ADDED*

### **Successful Implementation (August 1, 2025)**
Speaker Notes was successfully implemented as an experimental feature to validate the plugin architecture concepts. Key learnings:

#### **✅ Architecture Validation**
- **WindowManager Pattern**: Existing window management scales perfectly for new features
- **IPC Communication**: Event-driven main ↔ renderer communication works reliably
- **Content Protection**: macOS `setContentProtection()` provides robust recording privacy
- **Plugin Independence**: Feature operates completely independently of recording system

#### **✅ Technical Patterns Proven**
```typescript
// These patterns work excellently for plugin architecture:

1. Window Lifecycle Management:
   - createSpeakerNotes() → initialize()
   - closeSpeakerNotes() → cleanup()
   - Auto-save content → persistent state

2. IPC Event System:
   - 'speaker-notes:content-changed' → event-driven updates
   - 'speaker-notes:close-requested' → clean shutdown
   - Main ↔ Renderer communication → reliable messaging

3. UI Integration:
   - Toggle button with state sync → plugin enable/disable
   - Status monitoring → plugin health checking
   - Error handling → graceful degradation
```

#### **✅ User Experience Success**
- **Intuitive Controls**: Rich text formatting, transparency, drag/resize
- **Content Protection**: 100% invisible in screen recordings
- **Performance**: Zero impact on recording performance  
- **Integration**: Seamless main app integration

#### **✅ Plugin Architecture Preview**
```typescript
// Speaker Notes demonstrates ideal plugin behavior:

class SpeakerNotesPlugin {
  // ✅ Optional - can be disabled without affecting core functionality
  // ✅ Independent - no dependencies on other plugins  
  // ✅ Self-contained - all UI, logic, and state management internal
  // ✅ Event-driven - communicates via standardized IPC events
  // ✅ Graceful - handles errors without crashing system
}
```

### **🔧 Ready for Plugin Migration**
The Speaker Notes implementation serves as a **reference architecture** for the fresh rebuild:

1. **Copy Pattern**: WindowManager integration approach
2. **Copy IPC Structure**: Event naming and communication flow  
3. **Copy UI Integration**: Toggle button and state management
4. **Copy Error Handling**: Graceful failure and cleanup patterns

### **📊 Validation Results**
- **✅ Modularity**: Feature can be cleanly enabled/disabled
- **✅ Performance**: No impact on core recording functionality
- **✅ Reliability**: Stable operation across recording sessions
- **✅ User Adoption**: Immediate positive feedback and usage

**Status**: Production-ready reference implementation for plugin system architecture.

---

*This document will be updated as we iterate on the architecture and implementation details.*