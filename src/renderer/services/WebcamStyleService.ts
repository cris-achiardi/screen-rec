interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface WebcamStyle {
  // Shape system - only 2 options for simplicity
  shape: 'rounded-square' | 'circle';
  
  // Shadow system - always enabled with consistent settings
  shadow: {
    blur: number;
    offsetX: number;
    offsetY: number;
    color: string;
  };
  
  // Basic opacity control
  opacity: number;
}

export const DEFAULT_WEBCAM_STYLE: WebcamStyle = {
  shape: 'rounded-square',
  shadow: {
    blur: 20,
    offsetX: 0,
    offsetY: 8,
    color: 'rgba(0, 0, 0, 0.8)',
  },
  opacity: 1.0,
};

// Only 2 presets - keep it simple per roadmap
export const WEBCAM_STYLE_PRESETS = {
  'rounded-square': DEFAULT_WEBCAM_STYLE,
  'circle': { ...DEFAULT_WEBCAM_STYLE, shape: 'circle' as const }
};

export class WebcamStyleService {
  
  /**
   * Apply webcam styling with clipping path and shadow
   * @param ctx Canvas rendering context
   * @param video Webcam video element
   * @param style Style configuration
   * @param bounds Webcam position and dimensions (original, not square)
   */
  applyStyle(
    ctx: CanvasRenderingContext2D, 
    video: HTMLVideoElement, 
    style: WebcamStyle, 
    bounds: Rectangle
  ): void {
    ctx.save();
    
    // 1. Calculate mask bounds (square) centered within the original bounds
    const maskBounds = this.calculateMaskBounds(bounds);
    
    // 2. Calculate video draw area to fill the mask while preserving aspect ratio
    const videoBounds = this.calculateVideoBounds(video, maskBounds);
    
    // 3. Create shape path for shadow and clipping
    const shapePath = this.createShapePath(style.shape, maskBounds);
    
    // 4. Draw shadow first (before clipping)
    this.drawShadow(ctx, shapePath, style.shadow);
    
    // 5. Apply clipping path for the shape
    ctx.clip(shapePath);
    
    // 6. Apply opacity
    ctx.globalAlpha = style.opacity;
    
    // 7. Draw video at calculated position/size to fill mask while preserving aspect ratio
    ctx.drawImage(
      video, 
      videoBounds.x, 
      videoBounds.y, 
      videoBounds.width, 
      videoBounds.height
    );
    
    ctx.restore();
  }
  
  /**
   * Draw shadow for the shape
   * @param ctx Canvas rendering context
   * @param shapePath Path2D of the shape
   * @param shadow Shadow configuration
   */
  private drawShadow(
    ctx: CanvasRenderingContext2D, 
    shapePath: Path2D, 
    shadow: WebcamStyle['shadow']
  ): void {
    ctx.save();
    
    // Set shadow properties - Canvas API will handle the blur and offset
    ctx.shadowColor = shadow.color;
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetX = shadow.offsetX;
    ctx.shadowOffsetY = shadow.offsetY;
    
    // Fill the shape - Canvas will automatically create the blurred shadow
    ctx.fillStyle = shadow.color;
    ctx.fill(shapePath);
    
    ctx.restore();
  }

  /**
   * Create Path2D for the specified shape
   * @param shape Shape type
   * @param bounds Rectangle bounds
   * @returns Path2D object for clipping
   */
  private createShapePath(shape: WebcamStyle['shape'], bounds: Rectangle): Path2D {
    const path = new Path2D();
    const { width, height, centerX, centerY } = bounds;
    
    switch (shape) {
      case 'circle': {
        // Create perfect circle using smaller dimension for 1:1 aspect ratio
        const radius = Math.min(width, height) / 2;
        path.arc(centerX, centerY, radius, 0, Math.PI * 2);
        break;
      }
        
      case 'rounded-square': {
        // Enforce 1:1 aspect ratio for consistency
        const size = Math.min(width, height);
        const squareX = centerX - size / 2;
        const squareY = centerY - size / 2;
        const cornerRadius = size * 0.15; // 15% corner radius for professional look
        
        // Create rounded rectangle manually using arcTo
        this.createRoundedRectPath(path, squareX, squareY, size, size, cornerRadius);
        break;
      }
    }
    
    return path;
  }
  
  /**
   * Create a rounded rectangle path manually
   * @param path Path2D object to modify
   * @param x X coordinate
   * @param y Y coordinate  
   * @param width Rectangle width
   * @param height Rectangle height
   * @param radius Corner radius
   */
  private createRoundedRectPath(
    path: Path2D, 
    x: number, 
    y: number, 
    width: number, 
    height: number, 
    radius: number
  ): void {
    // Ensure radius doesn't exceed half the smallest dimension
    const maxRadius = Math.min(width, height) / 2;
    const r = Math.min(radius, maxRadius);
    
    path.moveTo(x + r, y);
    path.lineTo(x + width - r, y);
    path.arcTo(x + width, y, x + width, y + r, r);
    path.lineTo(x + width, y + height - r);
    path.arcTo(x + width, y + height, x + width - r, y + height, r);
    path.lineTo(x + r, y + height);
    path.arcTo(x, y + height, x, y + height - r, r);
    path.lineTo(x, y + r);
    path.arcTo(x, y, x + r, y, r);
    path.closePath();
  }
  
  /**
   * Calculate mask bounds (square area for the shape)
   * @param originalBounds Original webcam position and size
   * @returns Rectangle representing the square mask area
   */
  private calculateMaskBounds(originalBounds: Rectangle): Rectangle {
    // Use smaller dimension to create perfect square mask
    const size = Math.min(originalBounds.width, originalBounds.height);
    
    // Center the square mask within original bounds
    const x = originalBounds.x + (originalBounds.width - size) / 2;
    const y = originalBounds.y + (originalBounds.height - size) / 2;
    
    return {
      x,
      y,
      width: size,
      height: size,
      centerX: x + size / 2,
      centerY: y + size / 2
    };
  }

  /**
   * Calculate video drawing bounds to fill mask while preserving aspect ratio
   * @param video Video element to get natural dimensions
   * @param maskBounds Square mask bounds
   * @returns Rectangle for drawing video to fill mask
   */
  private calculateVideoBounds(video: HTMLVideoElement, maskBounds: Rectangle): Rectangle {
    const videoAspectRatio = video.videoWidth / video.videoHeight;
    const maskSize = maskBounds.width; // Square mask
    
    let videoWidth: number;
    let videoHeight: number;
    
    if (videoAspectRatio >= 1) {
      // Video is wider or square - fit height to mask, crop width
      videoHeight = maskSize;
      videoWidth = videoHeight * videoAspectRatio;
    } else {
      // Video is taller - fit width to mask, crop height  
      videoWidth = maskSize;
      videoHeight = videoWidth / videoAspectRatio;
    }
    
    // Center the video within the mask
    const x = maskBounds.centerX - videoWidth / 2;
    const y = maskBounds.centerY - videoHeight / 2;
    
    return {
      x,
      y,
      width: videoWidth,
      height: videoHeight,
      centerX: x + videoWidth / 2,
      centerY: y + videoHeight / 2
    };
  }

  /**
   * Calculate webcam bounds with 1:1 aspect ratio enforcement
   * @deprecated Use calculateMaskBounds instead - keeping for compatibility
   * @param originalBounds Original webcam position and size
   * @returns Rectangle with enforced square dimensions
   */
  enforceSquareAspectRatio(originalBounds: { x: number; y: number; width: number; height: number }): Rectangle {
    const size = Math.min(originalBounds.width, originalBounds.height);
    const x = originalBounds.x + (originalBounds.width - size) / 2;
    const y = originalBounds.y + (originalBounds.height - size) / 2;
    
    return {
      x,
      y,
      width: size,
      height: size,
      centerX: x + size / 2,
      centerY: y + size / 2
    };
  }
}