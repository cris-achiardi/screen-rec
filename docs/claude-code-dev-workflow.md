# Claude Code - Desarrollo ScreenRec Pro Sin Certificado Apple

## Contexto del Problema

ScreenRec Pro necesita permisos especiales de macOS (screen recording, camera, microphone) para funcionar. El problema actual:

- **Versión compilada ad-hoc**: Funciona pero cada build nuevo rompe permisos (macOS la ve como app nueva)
- **Versión desarrollo local**: Los cambios para compilar rompen `npm run dev`
- **Certificado Apple**: Cuesta $99/año y no es necesario para desarrollo

## Objetivo

Crear un sistema dual que permita:
1. **Desarrollo diario** con `npm run dev` sin interrupciones
2. **Testing de permisos** solo cuando sea necesario
3. **Preservar permisos** entre sesiones de desarrollo
4. **Builds de distribución** con ad-hoc signing

---

## Comando 1: Configuración Base Dual

### Instrucción para Claude Code:
```bash
claude-code "Modifica la configuración de ScreenRec Pro para implementar un sistema dual de desarrollo. Necesito:

1. FORGE.CONFIG.JS INTELIGENTE:
   - Detectar automáticamente el entorno (NODE_ENV, ELECTRON_IS_DEV, SKIP_SIGNING)
   - Aplicar signing SOLO en builds de distribución, nunca en desarrollo
   - Usar bundle ID consistente para preservar permisos
   - Logs claros sobre qué tipo de build se está ejecutando

2. PACKAGE.JSON SCRIPTS:
   - 'dev': desarrollo normal sin signing ni compilación
   - 'dev:permissions': proceso para otorgar permisos iniciales
   - 'build:unsigned': build local para testing sin signing
   - 'build:adhoc': build final con ad-hoc signing para distribución
   - 'test:permissions': build + abrir app para verificar permisos

3. CONFIGURACION AUTOMATICA:
   - Variables de entorno para controlar comportamiento
   - Fallbacks seguros si algo falla
   - Compatibilidad con la arquitectura actual de ComposedRecordingService

El objetivo es que 'npm run dev' funcione perfectamente para desarrollo diario y solo compile cuando realmente necesite testear permisos de macOS."
```

### Archivos Esperados:
- `forge.config.js` - Configuración dual automática
- `package.json` - Scripts optimizados
- Variables de entorno para control

---

## Comando 2: Sistema de Entitlements

### Instrucción para Claude Code:
```bash
claude-code "Crea el sistema completo de entitlements para macOS que soporte desarrollo sin certificados:

1. ENTITLEMENTS.DEV.PLIST (desarrollo):
   - Permisos permisivos para desarrollo local
   - com.apple.security.cs.allow-jit: true
   - com.apple.security.cs.allow-unsigned-executable-memory: true
   - com.apple.security.cs.disable-library-validation: true
   - Permisos específicos: camera, microphone, screen recording

2. ENTITLEMENTS.PLIST (distribución):
   - Permisos mínimos necesarios para funcionalidad
   - Hardened runtime compatible
   - Solo permisos esenciales: camera, microphone, audio-input

3. SCRIPT DE PERMISOS AUTOMATICO:
   - scripts/grant-permissions.sh que automatice:
     a) Hacer build unsigned
     b) Abrir la app para otorgar permisos
     c) Verificar que permisos fueron otorgados
     d) Limpiar builds temporales
   - Validación de que el proceso funcionó
   - Logs informativos para el usuario

4. DETECCION AUTOMATICA:
   - Usar entitlements.dev.plist en desarrollo
   - Usar entitlements.plist en distribución
   - Configuración automática según el contexto

Asegurate de que el sistema preserve permisos entre diferentes builds y que sea compatible con macOS Apple Silicon."
```

### Archivos Esperados:
- `entitlements.dev.plist` - Permisos desarrollo
- `entitlements.plist` - Permisos distribución  
- `scripts/grant-permissions.sh` - Automatización
- Integración automática en forge.config.js

---

## Comando 3: Permission Helper Service

### Instrucción para Claude Code:
```bash
claude-code "Implementa un sistema completo de verificación y manejo de permisos que se integre con ScreenRec Pro:

1. PERMISSIONHELPER SERVICE:
   - checkScreenRecording(): verificar permiso de grabación de pantalla
   - checkCamera(): verificar permiso de cámara  
   - checkMicrophone(): verificar permiso de micrófono
   - checkAllPermissions(): verificar todos los permisos necesarios
   - Métodos async con manejo de errores robusto
   - Detección del entorno (development vs production)

2. UI HELPER PARA PERMISOS:
   - Componente React que detecte permisos faltantes
   - Instrucciones claras paso a paso para otorgar permisos
   - Botones para abrir System Preferences directamente
   - Estado visual del progreso de permisos
   - Refresh automático después de otorgar permisos

3. INTEGRACION CON COMPOSEDRECORDINGSERVICE:
   - Verificar permisos antes de iniciar grabación
   - Fallbacks graceful si faltan permisos
   - Logging informativo sobre estado de permisos
   - No romper funcionalidad existente

4. SISTEMA DE VERIFICACION STARTUP:
   - Verificar permisos al inicio de la aplicación
   - Mostrar UI helper solo si faltan permisos críticos
   - Permitir continuar con funcionalidad limitada si es posible
   - Cache de estado de permisos para evitar verificaciones excesivas

El objetivo es que la app guíe automáticamente al usuario para obtener permisos necesarios sin frustraciones."
```

### Archivos Esperados:
- `src/services/PermissionHelper.ts` - Service principal
- `src/components/PermissionSetup.tsx` - UI helper
- Integración en startup de la aplicación
- Logging y error handling

---

## Comando 4: Workflow Optimization

### Instrucción para Claude Code:
```bash
claude-code "Optimiza completamente el workflow de desarrollo de ScreenRec Pro para que sea eficiente y libre de fricción:

1. BUNDLE ID MANAGEMENT:
   - Usar bundle ID consistente entre development y testing
   - Formato: com.screenrecpro.app para todas las versiones
   - Evitar que macOS vea cada build como app nueva
   - Preservar permisos entre diferentes tipos de build

2. LOGGING Y DEBUGGING:
   - Logs claros sobre tipo de build actual
   - Estado de signing y entitlements
   - Estado de permisos en tiempo real
   - Información útil para debugging de permisos

3. COMANDOS NPM OPTIMIZADOS:
   - Crear comando 'setup:permissions' que haga todo el proceso inicial
   - Comando 'dev:clean' que limpie builds y permita fresh start
   - Comando 'status' que muestre estado actual de permisos y configuración
   - Scripts que sean auto-documentados con --help

4. VALIDATION SYSTEM:
   - Verificar que forge.config.js está configurado correctamente
   - Validar que entitlements existen y son válidos
   - Checkear que scripts de bash tienen permisos de ejecución
   - Warning si faltan dependencias o configuraciones

5. DEVELOPER EXPERIENCE:
   - README actualizado con workflow claro
   - Troubleshooting guide para problemas comunes
   - Quick start guide para nuevos desarrolladores
   - Scripts que sean resilientes a errores

El objetivo final es que cualquier desarrollador pueda hacer 'npm run setup:permissions' una vez y luego 'npm run dev' funcione perfectamente todos los días."
```

### Archivos Esperados:
- Scripts NPM optimizados y documentados
- Sistema de validación y health checks
- Logging mejorado en toda la aplicación
- Documentación actualizada
- Troubleshooting helpers

---

## Verificación Post-Implementación

### Tests Básicos:
```bash
# 1. Desarrollo normal debe funcionar sin errores
npm run dev

# 2. Build unsigned debe compilar correctamente
npm run build:unsigned

# 3. Sistema de permisos debe funcionar
npm run setup:permissions

# 4. Verificar estado del sistema
npm run status
```

### Checklist de Funcionalidad:
- [ ] `npm run dev` inicia la app sin compilar
- [ ] Los permisos se preservan entre builds
- [ ] UI helper aparece cuando faltan permisos
- [ ] Build ad-hoc funciona para distribución
- [ ] Logging es claro e informativo
- [ ] No se rompe ComposedRecordingService actual

## Estructura Final Esperada

```
screenrec-pro/
├── forge.config.js              # Configuración dual automática
├── entitlements.dev.plist       # Permisos desarrollo
├── entitlements.plist           # Permisos distribución
├── scripts/
│   ├── grant-permissions.sh     # Automatización permisos
│   └── validate-setup.sh        # Validación configuración
├── src/
│   ├── services/
│   │   └── PermissionHelper.ts  # Verificación permisos
│   └── components/
│       └── PermissionSetup.tsx  # UI helper
├── package.json                 # Scripts optimizados
└── README.md                    # Documentación workflow
```

## Workflow Diario Final

```bash
# Primera vez (setup inicial)
npm run setup:permissions

# Desarrollo diario
npm run dev

# Verificar estado cuando hay problemas
npm run status

# Testing final antes de distribución
npm run build:adhoc
```

---

## Notas Importantes para Claude Code

### Consideraciones Técnicas:
- Preservar toda la funcionalidad existente de ComposedRecordingService
- Usar detección automática de entorno en lugar de configuración manual
- Incluir fallbacks seguros para todos los casos edge
- Logs informativos pero no verbosos en desarrollo normal

### Compatibilidad:
- macOS Apple Silicon (M1/M2/M3/M4)
- Electron + React + TypeScript stack actual
- Sistema de canvas y audio existente
- Arquitectura de servicios actual

### UX Goals:
- Zero fricción para desarrollo diario
- Setup de permisos debe ser one-time
- Errores claros y accionables
- Self-healing cuando sea posible