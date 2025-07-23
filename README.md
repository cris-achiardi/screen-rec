# ScreenRec Pro

🎥 **4K Screen + Webcam Recording Desktop App with 100% Local Storage**

A powerful, privacy-first desktop application for high-quality screen recording up to 4K resolution with optional webcam overlay. Built with Electron, React, and TypeScript.

## ✨ Features

- 🖥️ **Perfect Quality Recording**: Native aspect ratio detection eliminates video distortion on any display
- 📹 **Real-time Webcam Overlay**: Live picture-in-picture with professional audio mixing
- 🏠 **100% Local Storage**: No cloud uploads, complete privacy control
- ⚡ **Hardware Acceleration**: H.264 encoding with GPU optimization for smooth performance
- 🎵 **Professional Audio**: System audio + microphone mixing with AudioContext (like Loom)
- 🎯 **Single File Output**: Automatic real-time composition - no post-processing needed
- 🖥️ **Universal Display Support**: Works perfectly on MacBook M4, ultrawide, 4K, any aspect ratio
- 🛡️ **macOS 15.5 Compatible**: Full Sequoia support with proper permission system
- 📁 **Smart File Management**: Automatic naming, native save dialogs, file location opening
- 🔧 **Quality Presets**: 1080p, 2K, 4K options with optimized bitrates

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ and npm
- macOS 10.15+ (current focus platform)

### Installation

```bash
# Clone the repository
git clone git@github.com:cris-achiardi/screenrec-pro.git
cd screenrec-pro

# Install dependencies
npm install

# Start development server
npm start
```

### Building for Production (macOS)

**⚠️ IMPORTANT**: macOS builds require special entitlements for webcam/microphone permissions:

```bash
# Build and sign with proper entitlements
npm run package && ./scripts/sign-app.sh
```

**Why This Is Required:**
- macOS 15.5+ requires apps to have proper entitlements to appear in System Preferences
- Without signing, webcam/microphone permission dialogs won't appear
- The signing script applies necessary security entitlements automatically

### macOS Permissions Setup

**Camera & Microphone**: Automatically requested when you click "Include Webcam"
- App will show macOS system permission dialogs
- If denied, app opens System Preferences for manual approval

**Screen Recording**: Must be enabled manually:
1. Open **System Preferences** → **Security & Privacy** → **Privacy**
2. Find **Screen Recording** in the left sidebar  
3. Add and enable **screenrec-pro.app**
4. **Restart the app** after permission changes

## 📱 Usage

1. **Select Quality**: Choose from 1080p, 2K, or 4K recording quality
2. **Start Recording**: Click the green "Start Recording" button
3. **Choose Screen**: Select which screen/window to record (via system dialog)
4. **Control Recording**: Use pause/resume or stop as needed
5. **Save & Access**: Files are automatically saved with native file dialog

### Recording Controls

- **🟢 Start Recording**: Begin screen capture with selected quality
- **🔴 Stop Recording**: End recording and save file
- **🟡 Pause/Resume**: Temporarily pause without stopping
- **⚙️ Settings**: Configure advanced options (coming soon)

## 🏗️ Architecture

### Tech Stack
```
Frontend:     React 18 + TypeScript + Tailwind CSS
Desktop:      Electron + Electron Forge + Webpack  
State:        Zustand store management
Video:        MediaRecorder API + Electron desktopCapturer
Build:        Vite + PostCSS + TypeScript
UI:           Headless UI + Lucide React icons
```

### Project Structure
```
src/
├── main/                 # Electron main process
│   ├── main.ts          # App entry point & IPC handlers
│   └── services/        # Core system services
├── renderer/            # React frontend
│   ├── components/      # UI components
│   ├── hooks/          # Custom React hooks  
│   ├── services/       # Recording & capture logic
│   ├── stores/         # Zustand state management
│   └── types/          # TypeScript interfaces
└── preload/            # Secure API bridge
    └── preload.ts      # Main/renderer communication
```

### Core Services

- **ComposedRecordingService**: Real-time canvas composition with single file output (primary)
- **CaptureService**: Screen/webcam capture with quality management and permission handling
- **FileService**: Native file operations and management
- **useRecording**: React hook integrating all recording functionality with permission checks

## 🔧 Development

### Available Scripts

```bash
npm start              # Start development with hot reload
npm run package        # Build for production
npm run package && ./scripts/sign-app.sh  # Build and sign with entitlements (macOS)
npm run lint           # Run ESLint
npm run test           # Run test suite (coming soon)
```

### Development Features

- 🔥 **Hot Reload**: Instant updates during development
- 🐛 **DevTools**: Automatically opens Chrome DevTools
- 📝 **TypeScript**: Full type safety and IntelliSense
- 🎨 **Tailwind**: Utility-first CSS with JIT compilation

## 🛠️ Configuration

### Quality Settings
```typescript
'1080p': 1920×1080 @ 30fps (~8 Mbps)
'2k':    2560×1440 @ 30fps (~12 Mbps) 
'4k':    3840×2160 @ 30fps (~20 Mbps)
```

### Recording Formats
- **Primary**: WebM (VP9 + Opus)
- **Fallback**: WebM (VP8 + Opus)
- **Compatibility**: MP4 (H.264) - planned

## 🚧 Current Status

### ✅ Implemented  
- **Real-time Canvas Composition**: Single file output like Loom with 30fps performance
- **Perfect Video Quality**: Native aspect ratio detection for any display (MacBook M4, ultrawide, 4K)
- **Professional Audio Mixing**: System audio + microphone with AudioContext 
- **macOS 15.5 Permission System**: Full Sequoia compatibility with proper entitlements
- **Hardware Acceleration**: H.264 GPU encoding with VP9/VP8 fallbacks
- **Webcam Integration**: Real-time picture-in-picture overlay with natural mirroring
- **Native Electron APIs**: Screen capture with browser fallbacks
- **Comprehensive Error Handling**: Graceful fallbacks and cleanup procedures

### 🔄 In Progress  
- Settings panel with audio/video controls
- Recording management UI (history, preview)
- Multi-layout webcam positioning options

### ⏳ Planned
- Multiple output formats (MP4, different codecs)
- Custom keyboard shortcuts and hotkeys
- Advanced audio controls (gain, balance)
- Cross-platform builds (Windows, Linux)
- Recording analytics and optimization tools

## 🤝 Contributing

This project is currently in active development. Contributions, issues, and feature requests are welcome!

## 📄 License

MIT License - see LICENSE file for details

## 🏢 About

Developed by [Cristian Achiardi](https://github.com/cris-achiardi) with focus on privacy, performance, and user experience.

**Vision**: Professional-grade screen recording without subscriptions, cloud dependencies, or privacy compromises.

---

*Built with ❤️ using Claude Code for rapid development and iteration.*