/**
 * Utility functions for coordinate conversion and bounds management
 * Handles devicePixelRatio and work area constraints for precise recording
 */

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorkAreaOffset {
  x: number;
  y: number;
}

/**
 * Convert CSS pixel coordinates to physical pixels for canvas operations
 * This is crucial for devicePixelRatio > 1 displays (like Retina)
 */
export function toPhysicalPixels(area: Area, dpr: number = window.devicePixelRatio): Area {
  return {
    x: area.x * dpr,
    y: area.y * dpr,
    width: area.width * dpr,
    height: area.height * dpr
  };
}

/**
 * Convert physical pixels back to CSS pixels for UI positioning
 */
export function toCSSPixels(area: Area, dpr: number = window.devicePixelRatio): Area {
  return {
    x: area.x / dpr,
    y: area.y / dpr,
    width: area.width / dpr,
    height: area.height / dpr
  };
}

/**
 * Ensure area stays within work area bounds (prevents going behind menu bar)
 * Clamps coordinates to visible desktop space
 */
export function clampToWorkArea(area: Area, workAreaOffset: WorkAreaOffset): Area {
  return {
    x: Math.max(area.x, workAreaOffset.x),
    y: Math.max(area.y, workAreaOffset.y),
    width: area.width,
    height: area.height
  };
}

/**
 * Convert window-relative coordinates to screen-absolute coordinates
 * Essential for custom area recording coordinate conversion
 */
export function windowToScreenCoordinates(windowArea: Area, workAreaOffset: WorkAreaOffset): Area {
  return {
    x: windowArea.x + workAreaOffset.x,
    y: windowArea.y + workAreaOffset.y,
    width: windowArea.width,
    height: windowArea.height
  };
}

/**
 * Convert screen-absolute coordinates to window-relative coordinates
 */
export function screenToWindowCoordinates(screenArea: Area, workAreaOffset: WorkAreaOffset): Area {
  return {
    x: screenArea.x - workAreaOffset.x,
    y: screenArea.y - workAreaOffset.y,
    width: screenArea.width,
    height: screenArea.height
  };
}

/**
 * Get the proper canvas dimensions for recording based on source area and devicePixelRatio
 * This ensures pixel-perfect recording without stretching or distortion
 */
export function getCanvasRecordingDimensions(sourceArea: Area, maxDimensions: Area): Area {
  const dpr = window.devicePixelRatio;
  
  // Convert source area to physical pixels first
  const physicalSource = toPhysicalPixels(sourceArea, dpr);
  
  // Calculate scaling ratio to fit within max dimensions, never upscale
  const widthRatio = maxDimensions.width / physicalSource.width;
  const heightRatio = maxDimensions.height / physicalSource.height;
  const scalingRatio = Math.min(widthRatio, heightRatio, 1); // Never upscale
  
  return {
    x: 0, // Canvas always starts at 0,0
    y: 0,
    width: Math.round(physicalSource.width * scalingRatio),
    height: Math.round(physicalSource.height * scalingRatio)
  };
}

/**
 * Log coordinate debugging information
 */
export function logCoordinateDebug(label: string, area: Area, additionalInfo?: Record<string, any>): void {
  const dpr = window.devicePixelRatio;
  const physical = toPhysicalPixels(area, dpr);
  
  console.log(`🧭 ${label}:`, {
    css: `${area.x}, ${area.y}, ${area.width}×${area.height}`,
    physical: `${physical.x}, ${physical.y}, ${physical.width}×${physical.height}`,
    aspectRatio: (area.width / area.height).toFixed(2),
    devicePixelRatio: dpr,
    ...additionalInfo
  });
}