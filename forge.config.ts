import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';
import { WebpackPlugin } from '@electron-forge/plugin-webpack';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

import { mainConfig } from './webpack.main.config';
import { rendererConfig } from './webpack.renderer.config';

// 🔥 SMART DUAL CONFIGURATION SYSTEM
// Detects environment and applies appropriate signing/entitlements

// Environment detection
const isDevelopment = process.env.NODE_ENV === 'development';
const isElectronDev = process.env.ELECTRON_IS_DEV === 'true';
const skipSigning = process.env.SKIP_SIGNING === 'true';
const buildType = process.env.BUILD_TYPE || 'development';

// Determine if we should sign this build
const shouldSign = !isDevelopment && !isElectronDev && !skipSigning && buildType !== 'unsigned';

// Consistent bundle ID for permission preservation
const CONSISTENT_BUNDLE_ID = 'com.screenrecpro.app';

// Choose appropriate entitlements file
const getEntitlementsFile = () => {
  return shouldSign ? './entitlements.plist' : './entitlements.dev.plist';
};

// Log build configuration
console.log('🔧 ScreenRec Pro Build Configuration:');
console.log(`   Environment: ${isDevelopment ? 'Development' : 'Production'}`);
console.log(`   Electron Dev: ${isElectronDev}`);
console.log(`   Build Type: ${buildType}`);
console.log(`   Skip Signing: ${skipSigning}`);
console.log(`   Will Sign: ${shouldSign ? '✅ Yes' : '❌ No'}`);
console.log(`   Bundle ID: ${CONSISTENT_BUNDLE_ID}`);
console.log(`   Entitlements: ${getEntitlementsFile()}`);
console.log('');

// Base packager configuration
const basePackagerConfig = {
  asar: true,
  // Ship the webpack output plus the HTML windows, which WindowManager loads from src/ with loadFile
  ignore: (file: string) =>
    /\.c?js\.map$/.test(file) ||
    (file !== '' && !/^[/\\](\.webpack|src$|src[/\\](overlay|area-selector))($|[/\\])/.test(file)),
  appBundleId: CONSISTENT_BUNDLE_ID,
  appCategoryType: 'public.app-category.productivity',
  extendInfo: {
    NSCameraUsageDescription: 'ScreenRec Pro needs camera access to include webcam overlay in your screen recordings.',
    NSMicrophoneUsageDescription: 'ScreenRec Pro needs microphone access to record audio for your screen recordings.',
    // Without this, Electron 39+ records silent system audio on macOS 14.2+
    NSAudioCaptureUsageDescription: 'ScreenRec Pro needs system audio access to include computer sound in your screen recordings.',
    NSScreenCaptureDescription: 'ScreenRec Pro needs screen recording access to capture your desktop for recordings.',
  }
};

// Add signing config only if needed
const packagerConfig = shouldSign 
  ? {
      ...basePackagerConfig,
      osxSign: {
        identity: '-', // Ad-hoc signing (no Apple Developer certificate needed)
        entitlements: getEntitlementsFile(),
        'entitlements-inherit': getEntitlementsFile(),
        'hardened-runtime': buildType === 'adhoc', // Only for final distribution builds
      } as any, // Type assertion for TypeScript
    }
  : basePackagerConfig;

const config: ForgeConfig = {
  packagerConfig,
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({}), 
    new MakerZIP({}, ['darwin']), 
    new MakerRpm({}), 
    new MakerDeb({})
  ],
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new WebpackPlugin({
      mainConfig,
      renderer: {
        config: rendererConfig,
        entryPoints: [
          {
            html: './src/index.html',
            js: './src/renderer.ts',
            name: 'main_window',
            preload: {
              js: './src/preload/preload.ts',
            },
          },
        ],
      },
      // Permissive CSP for development
      devContentSecurityPolicy: "default-src 'self' 'unsafe-inline' data: blob:; media-src 'self' blob: data:; script-src 'self' 'unsafe-eval' 'unsafe-inline';",
      // Disable hot reload in development to avoid require() conflicts
      devServer: {
        hot: false,
        liveReload: false,
        // The client requires the Node "events" module, which sandboxed preloads
        // no longer get from Electron 45 on
        client: false,
      },
    }),
    // Fuses for production builds only
    ...(shouldSign ? [
      new FusesPlugin({
        version: FuseVersion.V1,
        [FuseV1Options.RunAsNode]: false,
        [FuseV1Options.EnableCookieEncryption]: true,
        [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
        [FuseV1Options.EnableNodeCliInspectArguments]: false,
        [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
        [FuseV1Options.OnlyLoadAppFromAsar]: true,
      })
    ] : []),
  ],
};

// Final configuration summary
if (shouldSign) {
  console.log('🔐 Signed build configuration active - suitable for distribution');
} else {
  console.log('⚡ Development build configuration active - optimized for fast iteration');
}

export default config;
