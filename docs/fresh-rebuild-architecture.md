# Weave - Fresh Rebuild Architecture Plan

**Version**: 1.1  
**Date**: August 1, 2025  
**Brand**: Weave (useweave.app)  
**Objective**: Design a modular, plugin-first architecture for clean rebuild

> 🧵 **Weave Philosophy**: Every feature is a thread in the fabric. Core threads provide structure, feature threads add richness. When woven together seamlessly, they create a professional recording experience that adapts to any workflow.

---

## 📁 **References Folder Strategy**

### **Code Access Plan for Fresh Rebuild**
When creating the new Weave project, we need access to proven implementations from the current ScreenRec Pro codebase. Here's the strategy:

#### **Setup Process:**
1. **Create References Folder**: Copy entire current codebase to `references/` folder in new project
2. **Add to .gitignore**: Keep references out of version control (`references/` → .gitignore)
3. **Development Access**: Use `references/src/...` paths for all file references in this document
4. **Cleanup Strategy**: Remove `references/` folder once rebuild is stable and tested
5. **Safety Net**: Keep original project as backup for any missed implementation details

#### **Reference Structure:**
```
weave/
├── references/           # Complete ScreenRec Pro codebase (gitignored)
│   ├── src/
│   │   ├── main/
│   │   ├── renderer/
│   │   └── overlay/
│   ├── docs/
│   ├── package.json
│   └── ...
├── src/                  # New Weave modular implementation
├── docs/
└── package.json
```

#### **Benefits:**
- ✅ Complete access to all working implementations
- ✅ Clean separation between old and new code  
- ✅ Safety net with original project preserved
- ✅ Easy cleanup once rebuild is complete
- ✅ No risk of missing critical implementation details

**Important**: All file references in this document use `references/src/...` paths assuming this setup.

---

## 🌐 **Cross-Platform Strategy**

### **Single Project, Multi-Platform Approach**
Weave will be built as **one cross-platform project** rather than separate OS-specific codebases, leveraging Electron's cross-platform capabilities and our plugin architecture.

#### **Platform Compatibility Plan**
**Target Platforms:**
- ✅ **macOS** (Primary development & testing platform)
- ✅ **Windows** (Secondary testing platform available)  
- 🔮 **Linux** (Future consideration)

#### **Development Workflow**
```bash
# Single codebase development
weave/
├── src/                  # Shared core functionality (90%)
├── plugins/             # Platform-specific plugins (10%)
└── build/               # Platform-specific build configs
```

**Build & Test Process:**
1. **Code on one machine** (macOS or Windows)
2. **Build for both platforms** from same codebase
3. **Test each build on target OS**

```bash
# Cross-platform building
npm run make                    # Current platform
npm run make -- --platform=win32  # Windows build
npm run make -- --platform=darwin # macOS build
```

### **macOS-Specific Code Requiring Windows Alternatives**

#### **1. Permission System**
```typescript
// Current macOS implementation
systemPreferences.getMediaAccessStatus('camera')
systemPreferences.askForMediaAccess('camera')
shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera')

// Windows: No explicit permission system, direct getUserMedia() approach
```

#### **2. Window Management** 
```typescript
// macOS-specific window behavior
if (process.platform === 'darwin') {
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  window.setWindowLevel(8); // kCGFloatingWindowLevel
}

// Windows equivalent: window.setAlwaysOnTop(true)
```

#### **3. Content Protection**
```typescript
// macOS only - prevents screen recording of specific windows
if (window.setContentProtection) {
  window.setContentProtection(true); // Speaker Notes privacy
}

// Windows: No direct equivalent, may need alternative approach
```

#### **4. Code Signing & Entitlements**
- **macOS**: `entitlements.mac.plist` + `scripts/sign-app.sh`
- **Windows**: Certificate-based code signing (different process)

### **Platform Abstraction Strategy**

#### **PlatformService Plugin**
```typescript
// Platform-specific operations abstracted into service
class PlatformService implements RecordingPlugin {
  id = 'platform-service';
  optional = false; // Core functionality
  
  async requestCameraPermission(): Promise<boolean> {
    if (process.platform === 'darwin') {
      return systemPreferences.askForMediaAccess('camera');
    } else if (process.platform === 'win32') {
      // Windows: No explicit permission needed, try direct access
      return true; 
    }
    return false;
  }
  
  configureFloatingWindow(window: BrowserWindow): void {
    if (process.platform === 'darwin') {
      window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      window.setWindowLevel(8);
    } else if (process.platform === 'win32') {
      window.setAlwaysOnTop(true, 'screen-saver');
      // Windows-specific window configuration
    }
  }
  
  getVideoSavePath(): string {
    if (process.platform === 'darwin') {
      return path.join(os.homedir(), 'Documents', 'weave-videos');
    } else if (process.platform === 'win32') {
      return path.join(os.homedir(), 'Documents', 'Weave Videos');
    }
    return path.join(os.homedir(), 'weave-videos');
  }
}
```

### **Windows-Specific Considerations**

#### **1. Permission Model**
- **No explicit permission dialogs** like macOS
- **Direct getUserMedia()** approach for camera/microphone
- **Screen capture** works similarly but different UX patterns

#### **2. Window Behavior**
- **Always-on-top**: Different levels and behavior
- **Window positioning**: Different screen coordinate systems
- **Multi-monitor**: Windows handles differently than macOS

#### **3. File System**
- **Paths**: `%USERPROFILE%/Documents` vs `~/Documents`
- **File associations**: Different registry-based approach
- **Auto-save locations**: Windows-style folder naming

#### **4. Build & Distribution**
```typescript
// forge.config.ts - Multi-platform build
makers: [
  new MakerSquirrel({}, ['win32']), // Windows installer
  new MakerZIP({}, ['darwin']),     // macOS app bundle
  new MakerDeb({}, ['linux'])       // Linux package (future)
]
```

### **Implementation Phases**

#### **Phase 1: Platform Abstraction (Day 1-2)**
- Create `PlatformService` plugin for OS-specific operations
- Abstract permission handling into platform-aware methods
- Extract window management behavior into configurable service

#### **Phase 2: Windows Compatibility (Day 3-4)**  
- Test core recording functionality on Windows
- Adapt floating window behavior for Windows UI patterns
- Handle Windows-specific file paths and permissions

#### **Phase 3: Cross-Platform Polish (Day 7-8)**
- Refine platform-specific UX differences
- Set up Windows code signing process
- Create platform-specific build and test workflows

### **Testing Strategy**

#### **Core Features (Test on Both Platforms)**
- ✅ Screen recording functionality and performance
- ✅ Audio capture and mixing quality
- ✅ File saving and organization
- ✅ Plugin system enable/disable
- ✅ UI responsiveness and interactions

#### **Platform-Specific (Test on Target OS)**
- ✅ Permission dialogs and grant/deny flows
- ✅ Window behavior (positioning, always-on-top, multi-monitor)
- ✅ File system paths and auto-save locations
- ✅ Performance characteristics and resource usage

### **Benefits of Single-Project Approach**
- ✅ **Shared Core Logic**: 90% of code identical across platforms
- ✅ **Plugin Architecture**: Perfect for OS-specific feature toggles
- ✅ **Easier Maintenance**: One codebase, synchronized features
- ✅ **Electron's Strength**: Built for cross-platform development
- ✅ **Faster Development**: Code once, test everywhere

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
  
  // Reference: references/src/renderer/services/CaptureService.ts (getScreenStream)
  // Working solution: desktopCapturer.getSources() 
}
```

#### **2. Audio Mixer Plugin**
```typescript
class AudioMixerPlugin implements RecordingPlugin {
  id = 'audio-mixer';
  optional = false;
  
  // Reference: references/src/renderer/services/ComposedRecordingService.ts (setupAudioProcessing)
  // Working solution: AudioContext with system + mic mixing at 80%/100%
}
```

#### **3. File Manager Plugin**
```typescript
class FileManagerPlugin implements RecordingPlugin {
  id = 'file-manager';
  optional = false;
  
  // Reference: references/src/main/main.ts (getVideoSavePaths)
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
  
  // Reference: references/src/renderer/components/WebcamControls.tsx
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
  
  // Reference: references/src/renderer/components/SourceSelector.tsx (custom area)
  // Working solution: Visual overlay with coordinate detection
}
```

#### **6. Video Processing Plugin**
```typescript
class VideoProcessingPlugin implements RecordingPlugin {
  id = 'video-processing';
  optional = true;
  dependencies = ['area-selection'];
  
  // Reference: references/src/renderer/services/VideoProcessor.ts + FFmpegProcessor.ts
  // Working solution: Background FFmpeg cropping with progress tracking
}
```

#### **7. Speaker Notes Plugin** ⭐ *NEW*
```typescript
class SpeakerNotesPlugin implements RecordingPlugin {
  id = 'speaker-notes';
  optional = true;
  dependencies = [];
  
  // Reference: references/src/overlay/speaker-notes.html + WindowManager speaker notes methods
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

## 🎨 **Design System Foundation** ⭐ *REQUIRED BEFORE IMPLEMENTATION*

### **Design System Prerequisites**
Before implementing the plugin architecture, a complete design system must be built to ensure UI consistency and development efficiency.

#### **Reference Documents**: 
- `weave-design-system-pragmatic-gameplan.md` (Implementation plan)
- `src/design-system/tokens.ts` (Figma design tokens foundation)

#### **Design System Timeline** (5 weeks, completed before architecture implementation)
```
Week 1: Foundation + Core Components (Icon, Button, Typography, Switch, Containers)
Week 2: Complex Components (Dropdown, Tabs, Modal, Inputs)  
Week 3-4: Full Weave UI Implementation using design system
Week 5: Polish, accessibility, and optimization
```

#### **Why Design System First**
- ✅ **UI Consistency**: All plugins use same design language
- ✅ **Development Speed**: Pre-built components accelerate plugin UI development
- ✅ **Maintainability**: Centralized design decisions and token system
- ✅ **Quality**: Figma-accurate components with accessibility compliance
- ✅ **Efficiency**: No UI decisions during architecture implementation

#### **Design System Integration Points**
```typescript
// All plugin UIs will use design system components and tokens:

import { colors, typography, spacing, radius } from '../design-system/tokens';
import { Button, Icon, Switch, ControlPanel } from '../design-system';

class WebcamPlugin {
  createFloatingWindow() {
    // Uses: Design system components (Button, Icon, Switch)
    // Uses: Design tokens (colors.brand.primary, spacing[4], radius.m)
    // Uses: Typography tokens (typography.ui.button, typography.ui.label)
    // Uses: Consistent interaction patterns
  }
}

class SpeakerNotesPlugin {
  createNotesInterface() {
    // Uses: ControlPanel, Button, Icon components
    // Uses: Color tokens (colors.surface.primary, colors.text.primary)
    // Uses: Typography hierarchy (typography.display.heading, typography.ui.description)
    // Uses: Spacing tokens (spacing[5], spacing[3]) for consistent layouts
    // Uses: Accessibility patterns built into components
  }
}
```

#### **Component Requirements for Plugin Architecture**
Based on the plugins outlined in this document, the design system must include:

**Core UI Components:**
- Button (all variants: primary, secondary, ghost, destructive)
- Icon (Material Symbols integration)
- Switch (for plugin enable/disable)
- Typography (consistent text hierarchy)

**Form Components:**
- Dropdown (for settings and selections)
- Input fields (for configuration)
- Tabs (for settings organization)

**Layout Components:**
- ControlPanel (main container pattern)
- ControlGroup (form organization)
- Modal (for advanced settings)

**Plugin-Specific Components:**
- FloatingWindow base class (for webcam, speaker notes)
- StatusIndicator (for plugin state)
- DragHandle (for resizable elements)

#### **Design Token Foundation** (`tokens.ts`)
The existing `src/design-system/tokens.ts` provides the complete Figma-extracted foundation:

```typescript
// Proven token structure from Figma variables:
export const colors = {
  brand: { primary: '#5146e6', hover: '#401aca' },
  text: { primary: '#ffffff', inverted: '#111111', disabled: '#ffffff66' },
  interactive: { hover: '#111111', selectedBg: '#5146e666' },
  surface: { primary: '#1e1e1ee5', subtle: '#ffffff33', ghost: '#1111111a' },
  control: { waveform: '#26e589', off: '#ef1313' },
  border: { primary: '#363636' }
};

export const typography = {
  ui: {
    button: { fontFamily: 'Lexend Deca', fontSize: 16, fontWeight: 500 },
    label: { fontFamily: 'Lexend Deca', fontSize: 16, fontWeight: 300 },
    labelEmphasis: { fontFamily: 'Lexend Deca', fontSize: 16, fontWeight: 500 },
    description: { fontFamily: 'Lexend Deca', fontSize: 14, fontWeight: 300 }
  }
};

export const spacing = { 0: 0, 1: 2, 2: 4, 3: 8, 4: 12, 5: 16, 6: 24, 7: 32 };
export const radius = { s: 8, m: 12 };
```

**Plugin Integration**: All plugins will import and use these tokens directly for consistent styling.

#### **Styling Approach: Pure CSS Design System**
The Weave design system uses **no CSS frameworks** (no Tailwind, Bootstrap, etc.) to ensure complete control and precision:

```typescript
// Component styling approach:
import { colors, typography, spacing, radius } from '../design-system/tokens';

// CSS-in-JS or CSS Modules with design tokens:
const buttonStyles = {
  primary: {
    backgroundColor: colors.brand.primary,
    color: colors.text.primary,
    fontFamily: typography.ui.button.fontFamily,
    fontSize: typography.ui.button.fontSize,
    padding: `${spacing[3]}px ${spacing[4]}px`,
    borderRadius: radius.m
  }
};

// Or CSS custom properties:
:root {
  --weave-color-brand-primary: #5146e6;
  --weave-spacing-4: 12px;
  --weave-radius-m: 12px;
}
```

**Benefits:**
- ✅ **Pixel-Perfect**: Exact match to Figma designs without framework constraints
- ✅ **Performance**: No unused CSS, optimal bundle size
- ✅ **Flexibility**: Complete control over styling approach per component
- ✅ **Consistency**: All styling comes from centralized design tokens
- ✅ **Future-Proof**: No framework dependencies to maintain or migrate

#### **Success Criteria Before Architecture Implementation**
- [ ] Complete design system with all required components
- [ ] Storybook documentation showing all component variants  
- [ ] Design tokens (`tokens.ts`) properly integrated with styling approach
- [ ] Components tested for accessibility compliance
- [ ] UI patterns established for plugin enable/disable
- [ ] Performance benchmarks established (component render times)
- [ ] Token usage examples documented for plugin developers

### **Implementation Dependency Chain**
```
1. Design System (5 weeks) → 
2. Plugin Architecture (2 weeks) → 
3. Plugin Implementation (4 weeks) → 
4. Integration & Polish (2 weeks)

Total: ~13 weeks for complete Weave rebuild
```

---

## 🔧 **Technical Implementation Plan**

### **Phase 1: Core Foundation (Days 1-2)** *After Design System Completion*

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
// references/src/renderer/services/CaptureService.ts - getScreenStream()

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
// Reference: references/src/renderer/services/ComposedRecordingService.ts - setupAudioProcessing()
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
// Reference: references/src/renderer/components/WebcamControls.tsx + references/src/main/services/WindowManager.ts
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
    // Reference: references/src/main/services/WindowManager.ts - createWebcamPreview()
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

- FFmpeg binary detection & validation       → Copy from references/src/renderer/services/FFmpegProcessor.ts
- macOS code signing & permissions          → Copy from references/src/main/main.ts
- Audio level monitoring & visualization     → Copy from references/src/renderer/services/ComposedRecordingService.ts
- Retina display scaling calculations        → Copy from references/src/renderer/services/VideoProcessor.ts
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

### **Week 5 Checkpoint: Design System Complete** ⭐ *PREREQUISITE*
**Test**: All UI components ready for plugin implementation
```typescript
// Design system validation:
import { Button, Icon, Switch, ControlPanel, Dropdown } from './design-system';

// All components render correctly
// Storybook shows all variants
// Accessibility tests pass
// Performance benchmarks met
```

### **Day 2 Checkpoint: Foundation** *(After Design System)*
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
// User gets clear feedback about disabled features using design system components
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