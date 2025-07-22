# Changelog

All notable changes to ScreenRec Pro will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **Stream Composition**: Real-time video mixing of screen + webcam for actual recording
- Canvas-based compositor with 25fps optimized rendering for smooth performance
- Professional audio mixing with AudioContext and gain control (screen 80% + mic 100%)
- Microphone audio recording support with echo cancellation and noise suppression
- **Webcam Integration**: Picture-in-picture webcam overlay with real-time preview
- Floating webcam overlay with 4 corner positioning (top/bottom + left/right)
- 3 webcam size options: small (128x96), medium (192x144), large (256x192)
- Webcam controls with toggle switch, position cycling, and size cycling
- Real-time webcam preview with mirror effect and status indicators
- Hover controls for overlay: toggle, position, size, close
- Smart webcam state management with loading, error, and disabled states

### Fixed
- **Performance Issues**: Optimized stream composition to prevent video freezing/lagging
- FPS throttling with frame-time control to reduce CPU usage
- Canvas performance optimizations (alpha: false, willReadFrequently, desynchronized)
- Error handling in composition loop to prevent crashes
- **Source Selection UI**: Visual interface to choose which screen or window to record
- Beautiful modal with thumbnail previews of all available capture sources
- Separate sections for "Screens & Displays" and "Application Windows"
- Real-time source thumbnails with fallback handling
- Cancel/confirm workflow for source selection
- Smart auto-selection of primary display as default choice

### Fixed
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
- **Stream Composition**: Canvas-based real-time video mixing at recording resolution
- **Audio Processing**: Professional AudioContext-based mixing with gain controls
- **Performance**: Optimized rendering loop with FPS throttling and error handling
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
- 🔄 **Screen Capture**: Native Electron implementation (requires permission setup)
- ⏳ **Webcam Integration**: Basic implementation, needs UI integration
- ⏳ **Advanced Features**: Multi-layout, hardware acceleration, FFmpeg integration

### Known Issues
- macOS screen recording permission must be manually enabled in System Preferences
- Electron desktopCapturer requires app restart after permission changes
- VS Code restart needed for permission changes to take effect

### Next Steps
1. **Permission UI**: Add permission status checker and setup guide
2. **Source Selection**: UI for choosing specific screens/windows
3. **Webcam Integration**: Picture-in-picture overlay system
4. **Advanced Recording**: Hardware acceleration, multiple formats
5. **Settings Panel**: Configuration UI for advanced options