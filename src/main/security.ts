import { app, WebPreferences } from 'electron';

/** Isolation settings shared by every BrowserWindow, in all build modes. */
export const SECURE_WEB_PREFERENCES: WebPreferences = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
};

/**
 * The app only ever loads its own pages, and always from the main process (loadURL/loadFile,
 * which these events do not cover). Anything a page itself tries to open is denied.
 */
export function denyNavigationAndNewWindows(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-frame-navigate', (event) => {
      console.warn('🔒 Blocked navigation');
      event.preventDefault();
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
}

/** Throws unless `fileName` is a bare file name that stays inside the directory it is joined to. */
export function assertSafeFileName(fileName: unknown): asserts fileName is string {
  if (
    typeof fileName !== 'string' ||
    fileName === '' ||
    fileName === '.' ||
    fileName === '..' ||
    /[/\\:\0]/.test(fileName) // ':' covers Windows drive prefixes and alternate data streams
  ) {
    throw new Error('Invalid file name');
  }
}

/** Throws unless `jobId` is safe to use in a temp file name. */
export function assertSafeJobId(jobId: unknown): asserts jobId is string {
  if (typeof jobId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(jobId)) {
    throw new Error('Invalid job id');
  }
}

/** Throws unless the crop area is made of whole pixels, since it is written into an FFmpeg filter. */
export function assertCropArea(area: { x: number; y: number; width: number; height: number }): void {
  const values = [area?.x, area?.y, area?.width, area?.height];
  if (!values.every(Number.isSafeInteger) || area.x < 0 || area.y < 0 || area.width <= 0 || area.height <= 0) {
    throw new Error('Invalid crop area');
  }
}
