# Weave - Product Brief & Roadmap v3.0
*Updated with fresh rebuild architecture and branding evolution*

> 🧵 **Weave Philosophy**: Every feature is a thread in the fabric. Core threads provide structure, feature threads add richness. When woven together seamlessly, they create a professional recording experience that adapts to any workflow.

## Product Brief

### Vision
**Weave** (useweave.app) - A modular, plugin-first screen recording application that adapts to any workflow. Built on a revolutionary **plugin architecture** where every feature is an optional thread that can be woven together or disabled cleanly. 4K recording, cross-platform compatibility, 100% local storage, maximum flexibility.

### Problem & Evolution
The recording software landscape forces users into rigid workflows that don't match their actual needs. ScreenRec Pro proved our technical capabilities but revealed architectural limitations when features couldn't be cleanly disabled.

**The Plugin Architecture Revolution**: Instead of dual-mode complexity, Weave uses a **modular plugin system** where users compose their perfect recording setup:

**Core Threads (Always Active)**:
- Screen capture, audio mixing, file management

**Feature Threads (Optional)**:
- Webcam overlay, area selection, video processing, speaker notes

**Result**: One application that scales from simple screen recording to professional content creation workflows based on which plugins users enable.

### Solution Architecture

**Plugin-First Architecture**:

#### **Core Plugin System**
```typescript
// Essential plugins that provide structure
- ScreenCapturePlugin: desktopCapturer + MediaRecorder
- AudioMixerPlugin: Professional mixing (system 80% + mic 100%)
- FileManagerPlugin: Auto-save to organized directories
- PlatformServicePlugin: Cross-platform compatibility (macOS/Windows)
```

#### **Feature Plugin Ecosystem**
```typescript
// Optional plugins users can enable/disable
- WebcamPlugin: Floating camera overlay with permissions
- AreaSelectionPlugin: Custom recording regions with visual overlay
- VideoProcessingPlugin: Background FFmpeg cropping and optimization
- SpeakerNotesPlugin: Content-protected floating notes window
```

#### **User Experience Modes**
**Simple Mode**: Core plugins only - instant screen recording
**Professional Mode**: All plugins enabled - full content creation suite
**Custom Mode**: User-selected plugin combinations

### Target Users

**Primary**: Content creators needing multi-format output
- Record once, export to Instagram (1:1), Stories (9:16), YouTube (16:9)
- Value time savings over manual re-recording
- Willing to pay premium for professional workflows

**Secondary**: Professionals needing quick documentation
- Developers, designers, product managers
- Need clean, cropped recordings fast
- Value privacy and local storage

### Competitive Positioning

**Unique Value Propositions**:
1. **Plugin architecture** - Users compose their perfect recording setup
2. **Cross-platform modularity** - Same codebase, consistent experience on macOS/Windows
3. **Pay-for-what-you-use** - No forced bundling of unwanted features
4. **Community extensibility** - Plugin marketplace for specialized needs
5. **Performance isolation** - Plugin failures don't break core recording
6. **100% local processing** - No cloud dependency, maximum privacy

---

## Updated Roadmap

### ✅ **Phase 1: MVP Foundation** (Completed)
**Objective**: Stable 4K recording with webcam overlay

**Achievements:**
- [x] Real-time canvas composition (Loom-style single file output)
- [x] 4K/2K/1080p quality presets with hardware acceleration
- [x] Dynamic webcam positioning and styling during recording
- [x] Professional audio mixing (system + microphone)
- [x] macOS permissions system with proper code signing
- [x] Cross-platform Electron build system

**Result**: Solid foundation for advanced features

---

## 🚀 **MAJOR PIVOT: Fresh Rebuild with Plugin Architecture**

### **Why Rebuild vs Refactor**
- **Current build time**: 8-9 days (proven velocity)
- **Refactor estimate**: 4-6 weeks (3-4x slower) 
- **Coupling issues**: Webcam disable incident revealed tight dependencies
- **Knowledge advantage**: We have working solutions for all complex problems

### **Success Criteria for Plugin System**
```typescript
// This should work without breaking anything:
pluginManager.disable('webcam');
pluginManager.disable('area-selection');
// → App still records fullscreen perfectly
```

### **Rebuild Strategy**
- **References folder**: Complete ScreenRec Pro codebase available during rebuild
- **Cross-platform design**: Single codebase for macOS and Windows
- **Brand evolution**: ScreenRec Pro → **Weave** (useweave.app)
- **8-day timeline**: Proven architecture with validated solutions

---

### ✅ **Phase 2: Area Selection & Performance** (Completed)
**Objective**: Custom recording areas with optimized performance

**Major Achievements:**
- [x] **Visual area selector** with format presets (1:1, 16:9, 9:16, custom)
- [x] **Recording area overlay** for visual recording boundaries
- [x] **Coordinate optimization** - eliminated 30fps math operations
- [x] **Recording corruption fix** - prevented premature stop button clicks
- [x] **Performance analysis** - identified real-time cropping bottleneck

**Critical Discovery**: Real-time canvas cropping is the performance bottleneck (100% CPU usage), leading to breakthrough post-processing architecture.

### ✅ **Phase 3: Post-Processing Architecture** (Completed)
**Objective**: Implement OBS-style background video processing

**Major Achievements:**
- [x] **Background video processor** using FFmpeg with hardware acceleration
- [x] **OBS-style UX flow**: Instant auto-save → Background processing → Separate cropped file
- [x] **Automatic directory organization**: Fullscreen/Cropped/Backup file structure
- [x] **Graceful failure handling**: Fallback to Canvas processing if FFmpeg fails
- [x] **Metadata embedding**: Recording area data preserved for processing
- [x] **Draggable webcam window**: Top-right corner positioning system
- [x] **Eliminated save dialogs**: Seamless automatic file management

**Performance Breakthrough Achieved:**
```typescript
// 96.8% CPU → 30% CPU reduction for area recording
recordFullScreen() → autoSave() → backgroundCrop() → separateFile()
```

**Success Criteria Met**: 
- ✅ 4K custom area recording at ~30% CPU usage during recording
- ✅ FFmpeg processing with audio preservation
- ✅ Professional-grade video quality maintained
- ✅ Non-blocking user workflow implemented

### 🔔 **Phase 3.1: Processing Notifications** (Next Priority)
**Objective**: Complete the post-processing UX with progress feedback

**Features:**
- [ ] **System tray progress indicators**: Show background processing status
- [ ] **Desktop notifications**: "Processing complete" alerts
- [ ] **Progress percentage display**: Real-time FFmpeg progress updates
- [ ] **Processing queue visualization**: Multiple concurrent jobs status
- [ ] **Completion sound effects**: Audio feedback for finished processing

**Success Criteria**: Users always know when background processing completes

---

## 🧵 **WEAVE REBUILD ROADMAP**

### 🏗️ **Phase 1: Fresh Rebuild Foundation** (8 Days)
**Objective**: Build Weave with modular plugin architecture

**Core Plugin Implementation:**
- [ ] **PluginManager system** - Load, enable, disable plugins seamlessly
- [ ] **EventBus architecture** - Plugin communication without tight coupling
- [ ] **ScreenCapturePlugin** - Port proven desktopCapturer logic
- [ ] **AudioMixerPlugin** - Port 80%/100% mixing ratios
- [ ] **FileManagerPlugin** - Port auto-save directory structure
- [ ] **PlatformServicePlugin** - Abstract macOS/Windows differences

**Feature Plugin Migration:**
- [ ] **WebcamPlugin** - Port floating window system with permissions
- [ ] **AreaSelectionPlugin** - Port visual overlay and coordinate detection
- [ ] **VideoProcessingPlugin** - Port FFmpeg background processing
- [ ] **SpeakerNotesPlugin** - Port content-protected floating notes

**Success Criteria**:
- ✅ All current ScreenRec Pro features work in modular form
- ✅ Any plugin can be disabled without affecting others
- ✅ Performance matches or exceeds current build (≤30% CPU)
- ✅ Cross-platform compatibility (macOS + Windows)

### 🎨 **Phase 2: Brand Integration & Polish** (3-4 Days)
**Objective**: Implement Weave visual identity and UX refinements

**Brand Implementation:**
- [ ] **Logo integration** - Threaded bars as functional UI elements
- [ ] **Color system** - #5146E6 purple throughout interface
- [ ] **Custom typography** - Rounded fonts from brand design
- [ ] **Plugin settings UI** - Intuitive enable/disable interface

**User Experience Polish:**
- [ ] **Onboarding flow** - First-time user plugin introduction
- [ ] **Error handling UX** - Graceful plugin failure communication
- [ ] **Performance indicators** - Real-time system resource display
- [ ] **Demo settings** - Complete UI visibility controls for recording

### 🌐 **Phase 3: Cross-Platform Deployment** (2-3 Days)
**Objective**: Production-ready builds for macOS and Windows

**Platform Implementation:**
- [ ] **Windows compatibility testing** - Full feature parity
- [ ] **Code signing setup** - Both platform certificate systems
- [ ] **Auto-updater system** - Seamless version updates
- [ ] **Distribution channels** - Mac App Store, Windows installer

### 💎 **Phase 4: Multi-Format Studio Foundation** (Future)
**Objective**: Build architecture for professional content creation

**Studio Mode Features:**
- [ ] **Timeline editor** with basic trim/split functionality
- [ ] **Multi-format export engine** - single recording → multiple aspect ratios
- [ ] **Subtitle system** with positioning based on recording area
- [ ] **Template system** for consistent branding across formats
- [ ] **Batch processing** for multiple recordings

**Metadata-Driven Editing**:
- Re-crop recordings from original full-screen source
- Adjust webcam positioning post-recording
- Export to different aspect ratios with smart cropping

### 🌐 **Phase 5: Advanced Features & Polish** (Future)
**Objective**: Professional-grade feature set

**Advanced Features:**
- [ ] **AI-powered subtitles** with Whisper integration
- [ ] **Smart scene detection** for automatic chapter marking
- [ ] **Brand kit integration** - consistent logos/colors across exports
- [ ] **Advanced audio processing** - noise reduction, level normalization
- [ ] **Plugin system** for community extensions

---

## Weave Monetization Strategy

### **Plugin-Based Pricing**
```
Weave Core (Free):
- ScreenCapturePlugin
- AudioMixerPlugin  
- FileManagerPlugin
- Basic recording up to 1080p
- 10-minute recording limit

Weave Pro ($39 one-time):
- All Core plugins
- WebcamPlugin (floating camera overlay)
- AreaSelectionPlugin (custom recording regions)
- SpeakerNotesPlugin (floating notes)
- Unlimited recording time
- 4K recording quality
- No watermark

Weave Studio ($19/month):
- All Pro plugins
- VideoProcessingPlugin (advanced exports)
- Future timeline editor
- Multi-format exports
- Priority support
- Early access to new plugins
```

### **Plugin Marketplace (Future)**
```
Community Plugins:
- Free community-developed plugins
- Template sharing system
- Custom recording configurations

Premium Plugins ($9-29):
- AI subtitle generation
- Advanced video effects
- Brand kit integration
- Enterprise features
```

### **Revenue Projections v2**
- **Year 1**: $50K (1,000 Quick Export Premium + 100 Studio subscriptions)
- **Year 2**: $200K (2,000 Premium + 500 Studio + multi-format demand)
- **Year 3**: $500K (established creator base + enterprise Studio plans)

**Key Growth Driver**: Content creators discovering 3x time savings from multi-format exports

---

## Technical Architecture v2

### **Dual-Mode System Design**

#### **Shared Recording Engine**
```typescript
// Universal foundation for both modes
interface RecordingConfig {
  quality: '4k' | '2k' | '1080p';
  recordingArea?: Area;
  metadata: RecordingMetadata;
}

class UniversalRecorder {
  recordFullScreen() // Always record full screen (optimal performance)
  embedMetadata()     // Future editor compatibility
  processOutput()     // Mode-specific processing
}
```

#### **Mode-Specific Processing**
```typescript
// Quick Export: Simple crop
class QuickExporter {
  async process(recording: Blob, area: Area): Promise<Blob> {
    return await this.cropVideo(recording, area);
  }
}

// Studio: Multi-format pipeline
class StudioProcessor {
  async process(recording: Blob, formats: Format[]): Promise<Blob[]> {
    return await Promise.all(
      formats.map(format => this.exportFormat(recording, format))
    );
  }
}
```

### **Performance Architecture**
```
Recording Phase: Full screen capture (30% CPU) ✅
Auto-Save Phase: Instant save to organized directories (0% user interaction) ✅
Processing Phase: Background FFmpeg crop/export (0% impact on recording) ✅
User Experience: Seamless workflow with automatic file management ✅
```

### **File Organization System**
```
~/Documents/screen-rec videos/
├── fullscreen/          # Fullscreen recordings
├── cropped/             # Final cropped videos
└── cropped/backup/      # Area recording backups (full screen)
```

### **Metadata System**
```json
{
  "screenrec": {
    "version": "2.0.0",
    "recordingArea": { "x": 100, "y": 200, "width": 1280, "height": 720 },
    "originalDimensions": { "width": 1920, "height": 1080 },
    "processingMode": "quick-export" | "studio",
    "exportFormats": ["16:9", "1:1", "9:16"],
    "webcamSettings": { "position": "top-right", "size": "medium" }
  }
}
```

---

## Success Metrics v2

### **Product-Market Fit Indicators**
- **Quick Export adoption**: >70% users complete first recording
- **Studio conversion**: >15% Quick Export users upgrade to Studio
- **Content creator retention**: >80% Studio users active after 3 months
- **Multi-format usage**: Average 2.5 formats exported per Studio recording

### **Technical Performance**
- **Recording performance**: <40% CPU usage during 4K recording
- **Processing speed**: <30 seconds background crop for 5-minute 4K video
- **User experience**: <3 seconds from "Stop" to "Recording Saved" notification
- **Quality**: >99% successful recordings, <0.1% corruption rate

### **Business Health**
- **Quick Export**: $25K MRR (1,000 users × $25 average)
- **Studio Mode**: $75K MRR (400 users × $187 average annual)
- **Total ARR Growth**: 200% year-over-year target
- **Churn**: <5% monthly for Studio subscribers

---

## Strategic Advantages

### **Technical Moats**
1. **Post-processing architecture**: Superior performance during recording
2. **Metadata system**: Enables advanced editing features competitors can't match
3. **Dual-mode codebase**: Serve both markets without complexity overhead

### **Market Positioning**
1. **Quick Export vs. Loom**: Better performance, local storage, one-time purchase
2. **Studio vs. Professional tools**: Easier workflow, designed for content creators
3. **Combined offering**: Unique value proposition in the market

### **Growth Strategy**
1. **Content creator focus**: Target YouTube, TikTok, Instagram creators
2. **Time-saving messaging**: "Record once, export everywhere"
3. **Community building**: Creator showcases, template sharing
4. **Freemium funnel**: Quick Export → Studio upgrade path

---

This updated roadmap positions ScreenRec Pro as a breakthrough solution for modern content creation workflows, solving both immediate recording needs and professional multi-format content production challenges.