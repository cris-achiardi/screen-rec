# Changelog

All notable changes to ScreenRec Pro will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **WebWorker GPU Acceleration**: OffscreenCanvas + WebWorker for GPU composition outside main thread
- **Multi-threaded Performance**: GPU operations isolated from UI thread for superior responsiveness
- **Hardware Acceleration Enhancement**: Electron flags enabled for optimal GPU performance
- **Smart Codec Selection**: H.264 prioritized for hardware acceleration, VP9/VP8 fallbacks
- **Intelligent Performance Cascading**: WebWorker GPU → Main Thread GPU → CPU fallback system
- **GPU-Accelerated Stream Composition**: Hardware-accelerated video mixing using WebGL/WebGL2 shaders
- WebGL-based GPUComposer with 30fps rendering for superior performance during heavy video content
- Intelligent fallback system: GPU acceleration → CPU composition based on WebGL availability
- **Stream Composition**: Real-time video mixing of screen + webcam for actual recording
- Canvas-based CPU compositor with 20fps optimized rendering and adaptive frame skipping
- Professional audio mixing with AudioContext and gain control (screen 80% + mic 100%)
- Microphone audio recording support with echo cancellation and noise suppression
- **Webcam Integration**: Picture-in-picture webcam overlay with real-time preview
- Floating webcam overlay with 4 corner positioning (top/bottom + left/right)
- 3 webcam size options: small (12%), medium (16%), large (20%) of canvas width
- Webcam controls with toggle switch, position cycling, and size cycling
- Real-time webcam preview with mirror effect and status indicators
- Hover controls for overlay: toggle, position, size, close
- Smart webcam state management with loading, error, and disabled states

### Fixed
- **Performance Bottlenecks for Modest Hardware**: WebWorker implementation eliminates main thread blocking
- **Frame Rate Optimization**: 4K recordings reduced to 24fps, optimized capture constraints
- **Memory Usage**: Efficient ImageBitmap transfers between threads reduce memory pressure
- **Critical Performance Issues**: GPU acceleration resolves video freezing during heavy content (YouTube, etc.)
- **WebGL Shader Compilation**: Fixed shader syntax errors that prevented GPU composer initialization
- Proper WebGL version directive placement and separate WebGL1/WebGL2 shader code paths
- Graceful error handling prevents UI crashes when WebGL is unavailable
- **Stream Composition Performance**: Optimized to prevent video freezing/lagging during playback
- FPS throttling with frame-time control and adaptive frame skipping to reduce CPU usage
- Canvas performance optimizations (alpha: false, willReadFrequently, desynchronized)
- Comprehensive error handling in composition loop to prevent crashes
- **Webcam Aspect Ratio**: Fixed distortion using actual video dimensions instead of hardcoded 4:3
- **Source Selection UI**: Visual interface to choose which screen or window to record
- Beautiful modal with thumbnail previews of all available capture sources
- Separate sections for "Screens & Displays" and "Application Windows"
- Real-time source thumbnails with fallback handling
- Cancel/confirm workflow for source selection
- Smart auto-selection of primary display as default choice
- Desktop capture now correctly records full screen instead of just browser window
- Quality selector buttons now properly change recording resolution
- Improved screen source selection to prioritize full desktop over individual windows
- Better TypeScript type definitions for desktop sources API

### Enhanced
- **Real-time composition updates**: Change webcam position/size during recording
- StreamComposer service with professional canvas-based video mixing
- AudioContext integration for high-quality multi-source audio mixing
- Microphone settings in app store with enabled/disabled state management
- App store with webcam settings: enabled/disabled, position, size
- Webcam settings synchronized with recording configuration
- useRecording hook handles webcam stream lifecycle management
- Webcam stream reuse for preview and recording efficiency
- CaptureService now accepts optional sourceId parameter for specific source recording
- useRecording hook supports source-specific recording workflow
- Native Electron screen capture using desktopCapturer API
- IPC communication system for secure main/renderer process communication
- Fallback system: Electron native → browser getDisplayMedia → error
- Native file save dialogs with proper filtering (.webm, .mp4)
- Automatic file location opening after successful save
- Screen source detection and selection with intelligent prioritization
- Enhanced permission management for macOS
- Comprehensive error handling with user-friendly messages

### Technical Notes
- **Multi-threaded Architecture**: WebWorker + OffscreenCanvas for non-blocking GPU operations
- **Performance Monitoring**: Real-time frame metrics with adaptive performance adjustments
- **Hardware Acceleration**: Native Electron GPU flags + intelligent codec selection
- **GPU Acceleration**: WebGL/WebGL2 shader-based video composition with 30fps target
- **Hardware Compatibility**: Three-tier fallback system (WebWorker GPU → Main GPU → CPU)
- **WebGL Optimization**: Efficient texture management and high-performance rendering pipeline
- **Stream Composition**: Dual-path rendering system (GPU + CPU) for maximum compatibility
- **Audio Processing**: Professional AudioContext-based mixing with gain controls
- **Performance Monitoring**: Real-time performance metrics with adaptive frame skipping
- **Error Recovery**: Comprehensive fallback systems prevent crashes and maintain functionality
- **Microphone Integration**: Echo cancellation, noise suppression, auto gain control
- Webcam preview implemented with HTML5 video element and real-time stream
- Position and size settings persist across app sessions through store

### Changed
- CaptureService now prioritizes Electron native APIs over browser APIs
- Improved screen source detection logic to avoid capturing app's own window
- Quality settings now properly passed through recording pipeline
- FileService uses native Electron file dialogs when available
- Improved error messages with specific guidance for different failure scenarios
- Better permission status reporting in console logs

### Technical Details
- **Main Process**: Added IPC handlers for desktop sources, file operations, system info
- **Preload Script**: Secure API bridge using contextBridge with proper type definitions
- **Renderer Process**: Enhanced services with dual implementation paths
- **Permission System**: Automatic camera permission requests, manual screen recording setup required
- **Quality Control**: Fixed quality selector to properly affect recording resolution

### Requirements
- **macOS Users**: Must enable screen recording permission in System Preferences → Security & Privacy → Privacy → Screen Recording
- **Development**: Restart VS Code after permission changes for proper effect

## [0.2.0] - 2024-07-21

### Added
- Core recording functionality with MediaRecorder API
- CaptureService for screen and webcam capture with quality settings (1080p/2K/4K)
- RecordingService with pause/resume functionality
- FileService for local file management
- Zustand store for global application state
- useRecording hook integrating all core services
- Dynamic UI with recording controls and status indicators
- Quality selector and error handling with notifications
- Recording state management (idle, recording, paused)

### Features
- **Screen Capture**: Full screen recording with configurable quality
- **Recording Controls**: Start, stop, pause, resume functionality
- **Quality Options**: 1080p, 2K, 4K recording support
- **File Management**: Automatic file naming with timestamps
- **Error Handling**: User-friendly error messages and recovery
- **State Management**: Reactive UI updates based on recording state

## [0.1.0] - 2024-07-21

### Added
- Initial project setup with Electron + React + TypeScript
- Electron Forge configuration with Webpack
- Tailwind CSS integration with PostCSS
- Core dependencies: React, Zustand, Headless UI, Lucide React
- Organized folder structure (main/renderer/preload)
- TypeScript interfaces for core services
- Basic dark theme UI with recording placeholder buttons
- Development environment setup and build configuration

### Technical Stack
- **Frontend**: React 18 + TypeScript + Tailwind CSS
- **Desktop**: Electron + Electron Forge + Webpack
- **State Management**: Zustand
- **UI Components**: Headless UI + Lucide React icons
- **Build System**: Webpack + PostCSS + TypeScript

### Project Structure
```
src/
├── main/           # Electron main process
├── renderer/       # React frontend
│   ├── components/ # UI components  
│   ├── hooks/      # Custom hooks
│   ├── services/   # Core services
│   ├── stores/     # Zustand stores
│   └── types/      # TypeScript definitions
└── preload/        # Electron preload scripts
```

## Development Notes

### Current Status
- ✅ **Basic Setup**: Electron + React + TypeScript working
- ✅ **Core Services**: Recording, capture, and file management implemented
- ✅ **UI Framework**: Responsive interface with state management
- ✅ **Permission System**: Native macOS permission handling
- ✅ **Screen Capture**: Native Electron implementation with source selection
- ✅ **Webcam Integration**: Full picture-in-picture implementation with controls
- ✅ **Stream Composition**: Real-time video mixing with webcam overlay
- ✅ **GPU Acceleration**: WebGL-based hardware acceleration with CPU fallback
- ✅ **Performance Optimization**: Resolved video freezing during heavy content
- ⏳ **Advanced Features**: Settings panel, permission UI, multi-layout support

### Known Issues
- macOS screen recording permission must be manually enabled in System Preferences
- Electron desktopCapturer requires app restart after permission changes
- VS Code restart needed for permission changes to take effect

### Next Steps
1. **Permission UI**: Add permission status checker and setup guide UI
2. **Settings Panel**: Configuration UI for advanced recording options
3. **Multi-layout Support**: Multiple webcam positions and custom layouts
4. **Format Options**: Additional output formats beyond WebM
5. **Cloud Integration**: Upload recordings to cloud storage services