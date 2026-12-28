# Windows Development Setup Guide

## Prerequisites

### Required Software

1. **Node.js 22.13+**
   - Download from: https://nodejs.org/
   - Choose LTS version (recommended)
   - Verify installation: `node --version` and `npm --version`

2. **Git**
   - Download from: https://git-scm.com/download/win
   - Use default installation options
   - Verify installation: `git --version`

3. **Code Editor**
   - Recommended: Visual Studio Code from https://code.visualstudio.com/
   - Alternative: Any editor with TypeScript support

### Optional but Recommended

1. **Windows Terminal** - Better command line experience
   - Install from Microsoft Store or GitHub releases
2. **PowerShell 7+** - Enhanced PowerShell experience
   - Download from: https://github.com/PowerShell/PowerShell

## Repository Setup

### 1. Clone the Repository

```bash
git clone https://github.com/cris-achiardi/screenrec-pro.git
cd screenrec-pro/screenrec-pro
```

### 2. Install Dependencies

```bash
npm install
```

This will install all required packages including:
- Electron and Electron Forge
- React 19 + TypeScript
- Tailwind CSS
- Build tools and development dependencies

### 3. Verify Installation

```bash
npm start
```

This should launch the Electron development server with hot reload.

## Tech Stack Overview

**Frontend**: React 18 + TypeScript + Tailwind CSS
**Desktop**: Electron + Electron Forge + Webpack
**State Management**: Zustand
**Video Processing**: MediaRecorder API + Electron desktopCapturer
**Build System**: Webpack + PostCSS + TypeScript
**UI Components**: Headless UI + Lucide React icons

## Development Workflow

### Available Scripts

```bash
npm start          # Start development with hot reload
npm run package    # Package app for current platform
npm run make       # Build distributables
npm run lint       # Run ESLint
```

### Development Features

- **Hot Reload**: Automatic updates during development
- **DevTools**: Chrome DevTools integration
- **TypeScript**: Full type safety and IntelliSense
- **Tailwind CSS**: Utility-first styling

## Windows-Specific Considerations

### Screen Recording Permissions

On Windows, screen recording typically requires:
1. Running as Administrator (for system-level capture)
2. Windows 10/11 privacy settings configuration
3. Possible antivirus software allowlisting

### Build and Distribution

For Windows builds:
```bash
npm run make
```

This creates Windows executables in the `out/make` directory.

### File Paths

- Project uses forward slashes in code
- Windows paths are automatically converted
- No manual path conversion needed

## Troubleshooting

### Common Issues

1. **Permission Errors**
   - Run terminal as Administrator
   - Check antivirus software blocking

2. **Node Modules Issues**
   - Delete `node_modules` and `package-lock.json`
   - Run `npm install` again

3. **Build Failures**
   - Ensure Node.js version is 22.13+
   - Check Windows SDK is installed for native modules

### Performance Tips

- Use SSD for faster builds
- Close unnecessary applications during development
- Consider Windows Subsystem for Linux (WSL) for better performance

## Project Structure

```
screenrec-pro/
├── src/
│   ├── main/              # Electron main process
│   ├── renderer/          # React frontend
│   │   ├── components/    # UI components
│   │   ├── services/      # Recording logic
│   │   └── stores/        # State management
│   └── preload/           # IPC bridge
├── package.json           # Dependencies and scripts
├── webpack.*.config.ts    # Build configuration
└── forge.config.ts        # Electron Forge config
```

## Next Steps

1. Explore the codebase starting with `src/renderer/App.tsx`
2. Check out the recording services in `src/renderer/services/`
3. Review the main process code in `src/main/main.ts`
4. Test screen recording functionality
5. Experiment with different quality settings

## Getting Help

- Review existing documentation in `docs/` folder
- Check the main README.md for current development status
- Look at the code comments for implementation details

---

**Note**: This is an Electron-based desktop application focused on local screen recording. All recording happens locally with no cloud dependencies.