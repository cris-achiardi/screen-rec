# ScreenRec Pro - Claude Development Notes

This document contains important development information for Claude Code assistance.

## Project Overview
ScreenRec Pro is a Loom-like screen recording application built with Electron + React + TypeScript. It provides real-time screen capture with webcam overlay and professional audio mixing.

## Architecture
- **Frontend**: React 18 + TypeScript + Tailwind CSS
- **Desktop**: Electron + Electron Forge + Webpack
- **State Management**: Zustand
- **Recording Strategy**: Real-time canvas composition with MediaRecorder
- **Audio**: AudioContext-based professional mixing

## Build Instructions (CRITICAL FOR macOS)

### Standard Build
```bash
npm run package
```

### macOS Permission Fix (REQUIRED)
Due to macOS 15.5+ permission system requirements, apps need proper entitlements and code signing:

```bash
# Build and sign with entitlements
npm run package && ./scripts/sign-app.sh
```

**Why This Is Needed:**
- macOS 15.5 Sequoia changed permission system - no manual app addition possible
- Apps require proper entitlements to appear in System Preferences permission lists
- Code signing with entitlements enables macOS system permission dialogs

### Manual Signing (if script fails)
```bash
codesign --force --deep --sign - --options runtime --entitlements entitlements.mac.plist out/screenrec-pro-darwin-arm64/screenrec-pro.app
```

## Core Services

### ComposedRecordingService (Primary)
- Real-time canvas-based recording composition
- Single file output (like Loom)
- 30fps composition with requestAnimationFrame
- Hardware-accelerated H.264 encoding
- Professional AudioContext mixing

### Key Features
- **Native Aspect Ratio Detection**: Automatically detects and preserves screen/webcam aspect ratios
- **Real-time Audio Mixing**: System audio (80%) + microphone (100%) with AudioContext
- **Performance Optimized**: No window switching freezes, smooth 30fps composition
- **Universal Display Support**: Works with any monitor aspect ratio (ultrawide, 4K, etc.)

## Permission System (macOS)

### Files Required
- `entitlements.mac.plist` - macOS security entitlements
- `scripts/sign-app.sh` - Post-build signing script

### Implementation
- Main process: `systemPreferences.askForMediaAccess()` for proper permission requests
- IPC handlers: `request-camera-permission`, `request-microphone-permission`
- WebcamControls: Requests permissions before getUserMedia()
- Graceful fallback: Opens System Preferences if permissions denied

## Development Commands

### Start Development
```bash
npm run start
```

### Build for Production
```bash
npm run package && ./scripts/sign-app.sh
```

### Run Tests/Lint
```bash
npm run lint
```

## Known Issues
- **macOS Only**: Screen recording permission must be manually enabled in System Preferences
- **Permission Timing**: Camera/microphone permissions requested when user clicks "Include Webcam"
- **First Launch**: May require app restart after granting screen recording permission

## File Structure
```
src/
├── main/                     # Electron main process
├── renderer/
│   ├── components/
│   │   ├── WebcamControls.tsx    # Permission-aware webcam toggle
│   │   └── WebcamOverlay.tsx     # Real-time webcam preview
│   ├── services/
│   │   ├── ComposedRecordingService.ts  # Main recording service
│   │   └── CaptureService.ts            # Screen/webcam capture
│   └── hooks/
│       └── useRecording.ts              # Main recording hook
└── preload/                  # IPC bridge

entitlements.mac.plist       # macOS security entitlements
scripts/sign-app.sh          # Post-build signing script
```

## Debugging
- Console logs are extensive with emoji prefixes for easy filtering
- Performance metrics logged every 5 seconds during recording
- Audio track details logged for debugging mixing issues

## Build Artifacts
- `out/screenrec-pro-darwin-arm64/screenrec-pro.app` - macOS executable
- Must be signed with entitlements for permission system to work properly

## Recent Major Changes
1. **Fixed macOS 15.5 Permission System** - Complete rebuild of permission architecture
2. **Native Aspect Ratio Support** - Eliminated video distortion on all displays
3. **Real-time Canvas Composition** - Breakthrough solution eliminating window switching freezes
4. **Professional Audio Mixing** - AudioContext-based dual audio track mixing
5. **Code Signing Implementation** - Proper macOS entitlements and signing workflow

## Development Rules (Phase 2+)

### Implementation Process
- **Always ask before implementing** - Human needs time to clarify solutions and provide input
- **Test frequently** - Human will test using `npm run dev` after each major change
- **Seek clarity** - If anything is unclear, especially visual solutions, ask for clarification
- **Document decisions** - Update development log with process, ideas, and pivoting moments

### Phase 2 Focus: Area Selection & Custom Recording Formats
- Current branch: `phase-2-area-selection`
- Development log: `docs/phase-2-development-log.md`
- Integration point: Extend existing ComposedRecordingService with minimal changes