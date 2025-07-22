// GPU Composition Worker - runs GPU operations off the main thread
// This worker handles WebGL rendering using OffscreenCanvas

/// <reference lib="webworker" />
import '../types/webworker';

interface CompositionSettings {
  quality: '1080p' | '2k' | '4k';
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  webcamEnabled: boolean;
}

interface WorkerMessage {
  type: 'init' | 'compose' | 'updateSettings' | 'stop';
  payload?: any;
}

class GPUCompositionWorker {
  private canvas: OffscreenCanvas | null = null;
  private gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private screenTexture: WebGLTexture | null = null;
  private webcamTexture: WebGLTexture | null = null;
  private uniforms: { [key: string]: WebGLUniformLocation | null } = {};
  private isWebGL2: boolean = false;
  private animationFrame: number | null = null;
  private settings: CompositionSettings | null = null;
  
  // Performance monitoring
  private performanceMonitor = {
    frameCount: 0,
    avgFrameTime: 0,
    isPerformancePoor: false
  };

  constructor() {
    self.onmessage = (e: MessageEvent<WorkerMessage>) => {
      this.handleMessage(e.data);
    };
  }

  private handleMessage(message: WorkerMessage) {
    switch (message.type) {
      case 'init':
        this.initializeWorker(message.payload);
        break;
      case 'compose':
        this.startComposition(message.payload);
        break;
      case 'updateSettings':
        this.updateSettings(message.payload);
        break;
      case 'stop':
        this.stopComposition();
        break;
    }
  }

  private async initializeWorker(payload: { canvas: OffscreenCanvas, settings: CompositionSettings }) {
    try {
      this.canvas = payload.canvas;
      this.settings = payload.settings;

      // Try WebGL2 first, then fallback to WebGL1
      this.gl = this.canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      });

      if (this.gl) {
        this.isWebGL2 = true;
        console.log('Worker: GPU Composer initialized with WebGL2');
      } else {
        this.gl = this.canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false
        });
        if (this.gl) {
          console.log('Worker: GPU Composer initialized with WebGL1');
        }
      }

      if (!this.gl) {
        throw new Error('WebGL not supported in worker');
      }

      await this.initShaders();
      this.setupGeometry();

      self.postMessage({
        type: 'initialized',
        success: true,
        webglVersion: this.isWebGL2 ? 'WebGL2' : 'WebGL1'
      });

    } catch (error) {
      console.error('Worker initialization failed:', error);
      self.postMessage({
        type: 'initialized',
        success: false,
        error: error.message
      });
    }
  }

  private async initShaders(): Promise<void> {
    if (!this.gl) return;

    // Vertex shader - simple quad
    const vertexShaderSource = this.isWebGL2 ? `#version 300 es
      in vec2 a_position;
      in vec2 a_texCoord;
      out vec2 v_texCoord;
      
      void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
        v_texCoord = a_texCoord;
      }
    ` : `
      attribute vec2 a_position;
      attribute vec2 a_texCoord;
      varying vec2 v_texCoord;
      
      void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
        v_texCoord = a_texCoord;
      }
    `;

    // Fragment shader - composite screen + webcam
    const fragmentShaderSource = this.isWebGL2 ? `#version 300 es
      precision highp float;
      
      in vec2 v_texCoord;
      uniform sampler2D u_screenTexture;
      uniform sampler2D u_webcamTexture;
      uniform vec4 u_webcamRect;
      uniform bool u_webcamEnabled;
      uniform bool u_webcamMirror;
      
      out vec4 outColor;
      
      void main() {
        vec4 screenColor = texture(u_screenTexture, v_texCoord);
        
        if (u_webcamEnabled) {
          vec2 webcamMin = u_webcamRect.xy;
          vec2 webcamMax = u_webcamRect.xy + u_webcamRect.zw;
          
          if (v_texCoord.x >= webcamMin.x && v_texCoord.x <= webcamMax.x &&
              v_texCoord.y >= webcamMin.y && v_texCoord.y <= webcamMax.y) {
            
            vec2 webcamCoord = (v_texCoord - webcamMin) / u_webcamRect.zw;
            
            if (u_webcamMirror) {
              webcamCoord.x = 1.0 - webcamCoord.x;
            }
            
            vec4 webcamColor = texture(u_webcamTexture, webcamCoord);
            
            vec2 border = step(vec2(0.02), webcamCoord) * (1.0 - step(vec2(0.98), webcamCoord));
            float borderFactor = border.x * border.y;
            
            outColor = mix(vec4(0.0, 0.0, 0.0, 1.0), webcamColor, borderFactor);
          } else {
            outColor = screenColor;
          }
        } else {
          outColor = screenColor;
        }
      }
    ` : `
      precision highp float;
      
      varying vec2 v_texCoord;
      uniform sampler2D u_screenTexture;
      uniform sampler2D u_webcamTexture;
      uniform vec4 u_webcamRect;
      uniform bool u_webcamEnabled;
      uniform bool u_webcamMirror;
      
      void main() {
        vec4 screenColor = texture2D(u_screenTexture, v_texCoord);
        
        if (u_webcamEnabled) {
          vec2 webcamMin = u_webcamRect.xy;
          vec2 webcamMax = u_webcamRect.xy + u_webcamRect.zw;
          
          if (v_texCoord.x >= webcamMin.x && v_texCoord.x <= webcamMax.x &&
              v_texCoord.y >= webcamMin.y && v_texCoord.y <= webcamMax.y) {
            
            vec2 webcamCoord = (v_texCoord - webcamMin) / u_webcamRect.zw;
            
            if (u_webcamMirror) {
              webcamCoord.x = 1.0 - webcamCoord.x;
            }
            
            vec4 webcamColor = texture2D(u_webcamTexture, webcamCoord);
            
            vec2 border = step(vec2(0.02), webcamCoord) * (1.0 - step(vec2(0.98), webcamCoord));
            float borderFactor = border.x * border.y;
            
            gl_FragColor = mix(vec4(0.0, 0.0, 0.0, 1.0), webcamColor, borderFactor);
          } else {
            gl_FragColor = screenColor;
          }
        } else {
          gl_FragColor = screenColor;
        }
      }
    `;

    const vertexShader = this.createShader(this.gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = this.createShader(this.gl.FRAGMENT_SHADER, fragmentShaderSource);

    if (!vertexShader || !fragmentShader) {
      throw new Error('Failed to create shaders');
    }

    this.program = this.gl.createProgram();
    if (!this.program) {
      throw new Error('Failed to create shader program');
    }

    this.gl.attachShader(this.program, vertexShader);
    this.gl.attachShader(this.program, fragmentShader);
    this.gl.linkProgram(this.program);

    if (!this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
      const error = this.gl.getProgramInfoLog(this.program);
      throw new Error(`Shader program link failed: ${error}`);
    }

    // Get uniform locations
    this.uniforms.screenTexture = this.gl.getUniformLocation(this.program, 'u_screenTexture');
    this.uniforms.webcamTexture = this.gl.getUniformLocation(this.program, 'u_webcamTexture');
    this.uniforms.webcamRect = this.gl.getUniformLocation(this.program, 'u_webcamRect');
    this.uniforms.webcamEnabled = this.gl.getUniformLocation(this.program, 'u_webcamEnabled');
    this.uniforms.webcamMirror = this.gl.getUniformLocation(this.program, 'u_webcamMirror');
  }

  private createShader(type: number, source: string): WebGLShader | null {
    if (!this.gl) return null;

    const shader = this.gl.createShader(type);
    if (!shader) return null;

    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const error = this.gl.getShaderInfoLog(shader);
      console.error('Shader compile error:', error);
      this.gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  private setupGeometry(): void {
    if (!this.gl || !this.program) return;

    // Create full-screen quad
    const positions = new Float32Array([
      -1, -1,  0, 1,
       1, -1,  1, 1,
      -1,  1,  0, 0,
       1,  1,  1, 0,
    ]);

    const buffer = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW);

    const positionLocation = this.gl.getAttribLocation(this.program, 'a_position');
    const texCoordLocation = this.gl.getAttribLocation(this.program, 'a_texCoord');

    this.gl.enableVertexAttribArray(positionLocation);
    this.gl.vertexAttribPointer(positionLocation, 2, this.gl.FLOAT, false, 16, 0);

    this.gl.enableVertexAttribArray(texCoordLocation);
    this.gl.vertexAttribPointer(texCoordLocation, 2, this.gl.FLOAT, false, 16, 8);
  }

  private getCanvasDimensions(quality: CompositionSettings['quality']): { width: number; height: number } {
    switch (quality) {
      case '4k':
        return { width: 3840, height: 2160 };
      case '2k':
        return { width: 2560, height: 1440 };
      case '1080p':
      default:
        return { width: 1920, height: 1080 };
    }
  }

  private calculateWebcamRect(
    position: CompositionSettings['webcamPosition'],
    size: CompositionSettings['webcamSize'],
    canvasWidth: number,
    canvasHeight: number
  ): [number, number, number, number] {
    const sizeFactors = {
      small: 0.12,
      medium: 0.16,
      large: 0.20
    };

    const webcamWidth = sizeFactors[size];
    const aspectRatio = 16 / 9;
    const webcamHeight = webcamWidth / aspectRatio * (canvasWidth / canvasHeight);
    const margin = 0.02;

    let x: number, y: number;

    switch (position) {
      case 'top-right':
        x = 1.0 - webcamWidth - margin;
        y = margin;
        break;
      case 'top-left':
        x = margin;
        y = margin;
        break;
      case 'bottom-right':
        x = 1.0 - webcamWidth - margin;
        y = 1.0 - webcamHeight - margin;
        break;
      case 'bottom-left':
        x = margin;
        y = 1.0 - webcamHeight - margin;
        break;
      default:
        x = 1.0 - webcamWidth - margin;
        y = margin;
    }

    return [x, y, webcamWidth, webcamHeight];
  }

  private createTexture(): WebGLTexture | null {
    if (!this.gl) return null;

    const texture = this.gl.createTexture();
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);

    return texture;
  }

  private renderFrame() {
    if (!this.gl || !this.program || !this.settings) return;

    const frameStartTime = performance.now();
    
    this.gl.useProgram(this.program);

    // Set uniforms
    if (this.settings.webcamEnabled && this.webcamTexture) {
      this.gl.activeTexture(this.gl.TEXTURE1);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.webcamTexture);
      this.gl.uniform1i(this.uniforms.webcamTexture, 1);

      const { width, height } = this.getCanvasDimensions(this.settings.quality);
      const webcamRect = this.calculateWebcamRect(
        this.settings.webcamPosition, 
        this.settings.webcamSize, 
        width, 
        height
      );
      this.gl.uniform4f(this.uniforms.webcamRect, ...webcamRect);
    }

    this.gl.uniform1i(this.uniforms.webcamEnabled, this.settings.webcamEnabled ? 1 : 0);
    this.gl.uniform1i(this.uniforms.webcamMirror, 1);

    // Render
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);

    // Performance monitoring
    const frameTime = performance.now() - frameStartTime;
    this.updatePerformanceMetrics(frameTime);
  }

  private updatePerformanceMetrics(frameTime: number): void {
    this.performanceMonitor.frameCount++;
    
    if (this.performanceMonitor.frameCount === 1) {
      this.performanceMonitor.avgFrameTime = frameTime;
    } else {
      this.performanceMonitor.avgFrameTime = 
        (this.performanceMonitor.avgFrameTime * 0.9) + (frameTime * 0.1);
    }
    
    // Report performance every 60 frames
    if (this.performanceMonitor.frameCount % 60 === 0) {
      const wasPerformancePoor = this.performanceMonitor.isPerformancePoor;
      this.performanceMonitor.isPerformancePoor = this.performanceMonitor.avgFrameTime > 25;
      
      if (wasPerformancePoor !== this.performanceMonitor.isPerformancePoor) {
        self.postMessage({
          type: 'performance',
          isPerformancePoor: this.performanceMonitor.isPerformancePoor,
          avgFrameTime: this.performanceMonitor.avgFrameTime
        });
      }
    }
  }

  private startComposition(payload: { screenImageBitmap: ImageBitmap, webcamImageBitmap?: ImageBitmap }) {
    if (!this.gl || !this.canvas || !this.settings) return;

    // Set up canvas dimensions
    const { width, height } = this.getCanvasDimensions(this.settings.quality);
    this.canvas.width = width;
    this.canvas.height = height;
    this.gl.viewport(0, 0, width, height);

    // Create and update textures
    if (!this.screenTexture) {
      this.screenTexture = this.createTexture();
    }
    if (this.settings.webcamEnabled && !this.webcamTexture) {
      this.webcamTexture = this.createTexture();
    }

    // Update textures with new frames
    if (this.screenTexture) {
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.screenTexture);
      this.gl.texImage2D(
        this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, 
        payload.screenImageBitmap
      );
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.screenTexture);
      this.gl.uniform1i(this.uniforms.screenTexture, 0);
    }

    if (this.settings.webcamEnabled && this.webcamTexture && payload.webcamImageBitmap) {
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.webcamTexture);
      this.gl.texImage2D(
        this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE,
        payload.webcamImageBitmap
      );
    }

    this.renderFrame();

    // Transfer frame back to main thread
    const pixels = new Uint8ClampedArray(width * height * 4);
    this.gl.readPixels(0, 0, width, height, this.gl.RGBA, this.gl.UNSIGNED_BYTE, pixels);
    self.postMessage({
      type: 'frameRendered',
      imageData: pixels,
      width,
      height
    });
  }

  private updateSettings(settings: CompositionSettings) {
    this.settings = settings;
  }

  private stopComposition() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    // Clean up WebGL resources
    if (this.gl) {
      if (this.screenTexture) {
        this.gl.deleteTexture(this.screenTexture);
        this.screenTexture = null;
      }
      if (this.webcamTexture) {
        this.gl.deleteTexture(this.webcamTexture);
        this.webcamTexture = null;
      }
    }

    self.postMessage({ type: 'stopped' });
  }
}

// Initialize worker
new GPUCompositionWorker();