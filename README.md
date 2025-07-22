# ScreenRec Pro

🎥 **4K Screen + Webcam Recording Desktop App with 100% Local Storage**

A powerful, privacy-first desktop application for high-quality screen recording up to 4K resolution with optional webcam overlay. Built with Electron, React, and TypeScript.

## ✨ Features

- 🖥️ **High-Quality Recording**: Screen capture up to 4K resolution (3840x2160)
- 📹 **Webcam Integration**: Optional webcam overlay with configurable positioning
- 🏠 **100% Local Storage**: No cloud uploads, complete privacy control
- ⚡ **Hardware Acceleration**: Native performance with system-level APIs
- 🎮 **Intuitive Controls**: Start, stop, pause, resume recording with visual feedback
- 📁 **Smart File Management**: Automatic naming, native save dialogs, file location opening
- 🔧 **Quality Presets**: 1080p, 2K, 4K options with optimized bitrates
- 🛡️ **Permission Management**: Secure, native macOS permission handling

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

### macOS Permissions Setup

**Important**: For screen recording to work, you must:

1. Open **System Preferences** → **Security & Privacy** → **Privacy**
2. Find **Screen Recording** in the left sidebar
3. Enable permission for your Electron app
4. **Restart VS Code** after permission changes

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

- **CaptureService**: Screen/webcam capture with quality management
- **RecordingService**: MediaRecorder integration with pause/resume
- **FileService**: Native file operations and management
- **useRecording**: React hook integrating all recording functionality

## 🔧 Development

### Available Scripts

```bash
npm start          # Start development with hot reload
npm run build      # Build for production  
npm run lint       # Run ESLint
npm run test       # Run test suite (coming soon)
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
- Core recording functionality with quality presets
- Native Electron screen capture with browser fallback
- Pause/resume recording capabilities  
- Native file save dialogs with proper filtering
- Permission management for macOS
- Reactive UI with recording state management

### 🔄 In Progress  
- Multi-screen/window source selection UI
- Webcam overlay positioning system
- Settings panel with advanced options

### ⏳ Planned
- Hardware acceleration support
- Multiple output formats (MP4, AVI)
- Custom keyboard shortcuts
- Batch processing capabilities
- Cross-platform builds (Windows, Linux)

## 🤝 Contributing

This project is currently in active development. Contributions, issues, and feature requests are welcome!

## 📄 License

MIT License - see LICENSE file for details

## 🏢 About

Developed by [Cristian Achiardi](https://github.com/cris-achiardi) with focus on privacy, performance, and user experience.

**Vision**: Professional-grade screen recording without subscriptions, cloud dependencies, or privacy compromises.

---

*Built with ❤️ using Claude Code for rapid development and iteration.*