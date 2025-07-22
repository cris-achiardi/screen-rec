# Claude Code - Instrucciones para ScreenRec Pro

## Contexto del Proyecto

Estás desarrollando **ScreenRec Pro**, una aplicación de escritorio para grabación de pantalla + webcam hasta 4K, con almacenamiento 100% local. El usuario es product designer con conocimientos básicos de frontend pero necesita ayuda con la implementación técnica.

## Stack Tecnológico Definido

```
Frontend: React + TypeScript + Tailwind CSS
Desktop: Electron + Electron Forge
Video Processing: FFmpeg (bundled)
State Management: Zustand
Build Tool: Vite
UI Components: Headless UI + Lucide React icons
```

## Arquitectura del Proyecto

### Estructura de Carpetas Target
```
screenrec-pro/
├── src/
│   ├── main/                 # Electron main process
│   │   ├── main.ts          # Entry point
│   │   ├── services/        # Core services
│   │   │   ├── CaptureService.ts
│   │   │   ├── RecordingService.ts
│   │   │   ├── EncodingService.ts
│   │   │   └── FileService.ts
│   │   └── utils/
│   ├── renderer/            # React frontend
│   │   ├── App.tsx
│   │   ├── components/      # UI components
│   │   ├── hooks/          # Custom hooks
│   │   ├── stores/         # Zustand stores
│   │   └── types/          # TypeScript types
│   └── preload/            # Electron preload scripts
├── public/
├── assets/
│   └── ffmpeg/             # FFmpeg binaries
└── forge.config.js
```

## Servicios Core a Implementar

### 1. CaptureService
```typescript
interface CaptureService {
  startScreenCapture(quality: VideoQuality): Promise<MediaStream>;
  startWebcamCapture(): Promise<MediaStream>;
  stopCapture(): void;
  switchPrimaryFeed(feed: 'screen' | 'webcam'): void;
}
```

### 2. RecordingService  
```typescript
interface RecordingService {
  startRecording(config: RecordingConfig): Promise<void>;
  stopRecording(): Promise<string>; // Returns file path
  pauseRecording(): void;
  resumeRecording(): void;
}
```

### 3. EncodingService
```typescript
interface EncodingService {
  detectHardwareCapabilities(): HardwareInfo;
  setupEncoder(quality: VideoQuality): EncoderConfig;
  combineStreams(screen: MediaStream, webcam: MediaStream): MediaStream;
}
```

### 4. FileService
```typescript
interface FileService {
  getDefaultSavePath(): string;
  ensureDirectoryExists(path: string): void;
  generateFileName(prefix: string): string;
  openFileLocation(filePath: string): void;
}
```

## Tipos TypeScript Principales

```typescript
type VideoQuality = '1080p' | '2k' | '4k';

interface RecordingConfig {
  quality: VideoQuality;
  includeWebcam: boolean;
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  primaryFeed: 'screen' | 'webcam';
  outputPath: string;
  fileName: string;
}

interface HardwareInfo {
  hasHardwareAcceleration: boolean;
  supportedEncoders: string[];
  maxRecommendedQuality: VideoQuality;
  availableMemory: number;
}
```

## Componentes UI Principales

### 1. MainWindow
- Controls de grabación (start/stop/pause)
- Preview de pantalla y webcam
- Configuración de calidad y layout
- Status indicator

### 2. SettingsPanel
- Configuración de calidad por defecto
- Rutas de guardado
- Shortcuts de teclado
- Hardware preferences

### 3. PreviewCanvas
- Composición en tiempo real de screen + webcam
- Drag & drop para reposicionar webcam
- Indicadores visuales de grabación

## Prioridades de Desarrollo

### Sprint 1: Foundation
1. **Setup inicial**: Electron + React + TypeScript
2. **Estructura básica**: Carpetas, routing, build system
3. **UI básico**: Layout principal, botones core
4. **FFmpeg integration**: Bundling y detección

### Sprint 2: Core Recording
1. **CaptureService**: Screen capture básico
2. **Simple recording**: MediaRecorder a archivo local
3. **File management**: Save, organize, open location
4. **Error handling**: Permisos, hardware issues

### Sprint 3: Advanced Features  
1. **Webcam integration**: Overlay positioning
2. **Quality settings**: 1080p/2K/4K support
3. **Hardware acceleration**: GPU encoding
4. **Stream combination**: Canvas + FFmpeg

### Sprint 4: Polish
1. **UI refinement**: Animations, feedback
2. **Settings persistence**: User preferences
3. **Keyboard shortcuts**: Power user features
4. **Build & distribution**: Installers, auto-updater

## Instrucciones Específicas para Claude Code

### Cuando inicies el proyecto:

1. **Usa Electron Forge** con template TypeScript + Webpack
2. **Instala dependencias core** inmediatamente:
   ```bash
   npm install react react-dom zustand @headlessui/react lucide-react
   npm install -D @types/react @types/react-dom tailwindcss
   ```

3. **Configura Tailwind** desde el inicio - el usuario lo prefiere

4. **Estructura el código** pensando en la expansión web futura:
   - Separa lógica de UI
   - Usa abstracciones para servicios
   - Mantén components agnósticos de Electron

### Patrones de código preferidos:

```typescript
// Hooks personalizados para lógica compleja
const useRecording = () => {
  const [isRecording, setIsRecording] = useState(false);
  // ...lógica
  return { isRecording, startRecording, stopRecording };
}

// Zustand para state global simple
const useAppStore = create((set) => ({
  currentQuality: '1080p' as VideoQuality,
  setQuality: (quality: VideoQuality) => set({ currentQuality: quality })
}));
```

### Prioriza simplicidad:
- Componentes pequeños y enfocados
- Lógica extraída a hooks/services
- Error boundaries en componentes principales
- Loading states para operaciones async

### FFmpeg Integration:
- Bundle FFmpeg binaries para cada platform
- Usa spawn process, no FFmpeg.js (mejor performance)
- Implementa fallbacks si hardware acceleration falla
- Log FFmpeg output para debugging

## Estilo de Comunicación

El usuario prefiere:
- Explicaciones técnicas claras pero no abrumadoras
- Código comentado explicando partes complejas
- Sugerencias de mejoras/optimizaciones
- Avisos sobre potential issues antes de que aparezcan

Cuando encuentres decisiones arquitectónicas importantes, explica las opciones y recomienda la mejor para este caso de uso específico.

## Objetivos del MVP

Al final del desarrollo, la app debe:
1. Grabar pantalla + webcam simultáneamente
2. Guardar en MP4 localmente
3. Soportar hasta 4K (con hardware adecuado)
4. Interface intuitiva y responsive
5. Builds funcionando en Mac/Windows/Linux

¡Empezemos con el desarrollo paso a paso!