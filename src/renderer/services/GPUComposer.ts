import { VideoQuality } from '../types';

interface CompositionSettings {
  quality: VideoQuality;
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  webcamEnabled: boolean;
}

export class GPUComposer {
  private static instance: GPUComposer;
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private screenTexture: WebGLTexture | null = null;
  private webcamTexture: WebGLTexture | null = null;
  private screenVideo: HTMLVideoElement;
  private webcamVideo: HTMLVideoElement;
  private animationFrame: number | null = null;
  private composedStream: MediaStream | null = null;
  private uniforms: { [key: string]: WebGLUniformLocation | null } = {};
  private isWebGL2: boolean = false;

  public static getInstance(): GPUComposer {
    if (!GPUComposer.instance) {
      GPUComposer.instance = new GPUComposer();
    }
    return GPUComposer.instance;
  }

  private constructor() {
    // Create canvas for GPU rendering
    this.canvas = document.createElement('canvas');
    
    try {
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
        console.log('GPU Composer initialized with WebGL2');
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
          console.log('GPU Composer initialized with WebGL1');
        }
      }

      if (!this.gl) {
        console.warn('WebGL not supported - GPU acceleration unavailable');
        return;
      }

      // Create video elements
      this.screenVideo = document.createElement('video');
      this.webcamVideo = document.createElement('video');
      
      // Configure for GPU processing
      this.screenVideo.autoplay = true;
      this.screenVideo.muted = true;
      this.screenVideo.playsInline = true;
      this.screenVideo.crossOrigin = 'anonymous';
      
      this.webcamVideo.autoplay = true;
      this.webcamVideo.muted = true;
      this.webcamVideo.playsInline = true;
      this.webcamVideo.crossOrigin = 'anonymous';

      // Add WebGL context loss handlers
      this.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        console.warn('WebGL context lost - disabling GPU acceleration');
        this.stopComposition();
        this.gl = null;
      });

      this.canvas.addEventListener('webglcontextrestored', () => {
        console.log('WebGL context restored - attempting to reinitialize');
        try {
          this.initShaders();
          this.setupGeometry();
        } catch (error) {
          console.warn('Failed to restore WebGL context:', error);
          this.gl = null;
        }
      });

      this.initShaders();
      this.setupGeometry();
    } catch (error) {
      console.warn('GPU Composer initialization failed:', error);
      this.gl = null;
    }
  }

  private initShaders(): void {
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
      console.warn('Failed to create shaders - GPU acceleration disabled');
      this.gl = null;
      return;
    }

    this.program = this.gl.createProgram();
    if (!this.program) {
      console.warn('Failed to create shader program - GPU acceleration disabled');
      this.gl = null;
      return;
    }

    this.gl.attachShader(this.program, vertexShader);
    this.gl.attachShader(this.program, fragmentShader);
    this.gl.linkProgram(this.program);

    if (!this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
      const error = this.gl.getProgramInfoLog(this.program);
      console.warn(`Shader program link failed: ${error} - GPU acceleration disabled`);
      this.gl = null;
      return;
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

  private getCanvasDimensions(quality: VideoQuality): { width: number; height: number } {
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
    position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left',
    size: 'small' | 'medium' | 'large',
    canvasWidth: number,
    canvasHeight: number
  ): [number, number, number, number] {
    // Size percentages
    const sizeFactors = {
      small: 0.12,
      medium: 0.16,
      large: 0.20
    };

    const webcamWidth = sizeFactors[size];
    const aspectRatio = 16 / 9; // Modern webcam aspect ratio
    const webcamHeight = webcamWidth / aspectRatio * (canvasWidth / canvasHeight);

    const margin = 0.02; // 2% margin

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

  private updateTexture(texture: WebGLTexture, video: HTMLVideoElement): void {
    if (!this.gl || !video.videoWidth) return;

    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      video
    );
  }

  private createTexture(): WebGLTexture | null {
    if (!this.gl) return null;

    const texture = this.gl.createTexture();
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    
    // Set texture parameters for video
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);

    return texture;
  }

  private renderFrame(settings: CompositionSettings): void {
    if (!this.gl || !this.program) return;

    // Only render if screen video is ready
    if (this.screenVideo.readyState < 2) return;

    this.gl.useProgram(this.program);

    // Update screen texture
    if (this.screenTexture && this.screenVideo.videoWidth > 0) {
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.updateTexture(this.screenTexture, this.screenVideo);
      this.gl.uniform1i(this.uniforms.screenTexture, 0);
    }

    // Update webcam texture if enabled
    if (settings.webcamEnabled && this.webcamTexture && this.webcamVideo.readyState >= 2) {
      this.gl.activeTexture(this.gl.TEXTURE1);
      this.updateTexture(this.webcamTexture, this.webcamVideo);
      this.gl.uniform1i(this.uniforms.webcamTexture, 1);

      // Calculate webcam rectangle
      const { width, height } = this.getCanvasDimensions(settings.quality);
      const webcamRect = this.calculateWebcamRect(settings.webcamPosition, settings.webcamSize, width, height);
      this.gl.uniform4f(this.uniforms.webcamRect, ...webcamRect);
    }

    // Set uniforms
    this.gl.uniform1i(this.uniforms.webcamEnabled, settings.webcamEnabled ? 1 : 0);
    this.gl.uniform1i(this.uniforms.webcamMirror, 1); // Always mirror webcam

    // Render
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
  }

  private startCompositionLoop(settings: CompositionSettings): void {
    let lastFrameTime = 0;
    let targetFPS = 30; // Higher FPS with GPU acceleration
    let frameInterval = 1000 / targetFPS;
    let performanceCheckCounter = 0;
    let averageFrameTime = 0;

    const renderFrame = (currentTime: number) => {
      const frameStartTime = performance.now();
      
      if (currentTime - lastFrameTime >= frameInterval) {
        this.renderFrame(settings);
        lastFrameTime = currentTime;
        
        // Monitor performance and adapt frame rate
        const frameTime = performance.now() - frameStartTime;
        performanceCheckCounter++;
        
        // Update running average
        averageFrameTime = averageFrameTime * 0.9 + frameTime * 0.1;
        
        // Check performance every 60 frames and adapt
        if (performanceCheckCounter >= 60) {
          if (averageFrameTime > 25) { // If frame time > 25ms (poor performance)
            targetFPS = Math.max(15, targetFPS - 5); // Reduce FPS but not below 15
            frameInterval = 1000 / targetFPS;
            console.warn(`GPU composition performance poor, reducing to ${targetFPS}fps`);
          } else if (averageFrameTime < 10 && targetFPS < 30) { // Good performance, can increase
            targetFPS = Math.min(30, targetFPS + 2); // Gradually increase back to 30fps
            frameInterval = 1000 / targetFPS;
            console.log(`GPU composition performance improved, increasing to ${targetFPS}fps`);
          }
          performanceCheckCounter = 0;
        }
      }
      
      this.animationFrame = requestAnimationFrame(renderFrame);
    };

    this.animationFrame = requestAnimationFrame(renderFrame);
  }

  private stopCompositionLoop(): void {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  async composeStreams(
    screenStream: MediaStream,
    webcamStream: MediaStream | null,
    settings: CompositionSettings
  ): Promise<MediaStream> {
    if (!this.gl) {
      throw new Error('WebGL not available for GPU composition');
    }

    console.log('Starting GPU-accelerated stream composition');

    // Set up canvas dimensions
    const { width, height } = this.getCanvasDimensions(settings.quality);
    this.canvas.width = width;
    this.canvas.height = height;
    this.gl.viewport(0, 0, width, height);

    // Create textures
    this.screenTexture = this.createTexture();
    if (settings.webcamEnabled) {
      this.webcamTexture = this.createTexture();
    }

    // Set up video sources
    this.screenVideo.srcObject = screenStream;
    if (webcamStream) {
      this.webcamVideo.srcObject = webcamStream;
    }

    // Wait for videos to be ready
    await Promise.all([
      new Promise((resolve) => {
        if (this.screenVideo.readyState >= 2) {
          resolve(void 0);
        } else {
          this.screenVideo.addEventListener('loadeddata', () => resolve(void 0), { once: true });
        }
      }),
      webcamStream ? new Promise((resolve) => {
        if (this.webcamVideo.readyState >= 2) {
          resolve(void 0);
        } else {
          this.webcamVideo.addEventListener('loadeddata', () => resolve(void 0), { once: true });
        }
      }) : Promise.resolve()
    ]);

    // Start rendering loop
    this.startCompositionLoop(settings);

    // Create stream from canvas
    const frameRate = 30; // Higher frame rate with GPU acceleration
    this.composedStream = this.canvas.captureStream(frameRate);

    // Add audio tracks
    const screenAudioTracks = screenStream.getAudioTracks();
    screenAudioTracks.forEach(track => {
      this.composedStream!.addTrack(track.clone());
    });

    if (webcamStream) {
      const webcamAudioTracks = webcamStream.getAudioTracks();
      webcamAudioTracks.forEach(track => {
        this.composedStream!.addTrack(track.clone());
      });
    }

    console.log('GPU composition started successfully:', {
      videoTracks: this.composedStream.getVideoTracks().length,
      audioTracks: this.composedStream.getAudioTracks().length,
      canvasSize: `${width}x${height}`,
      webglVersion: this.isWebGL2 ? 'WebGL2' : 'WebGL1'
    });

    return this.composedStream;
  }

  updateSettings(settings: CompositionSettings): void {
    // Settings will be applied in next frame render
    console.log('Updated GPU composition settings:', settings);
  }

  stopComposition(): void {
    console.log('Stopping GPU stream composition');

    this.stopCompositionLoop();

    // Clean up video sources
    this.screenVideo.srcObject = null;
    this.webcamVideo.srcObject = null;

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

    // Stop composed stream
    if (this.composedStream) {
      this.composedStream.getTracks().forEach(track => track.stop());
      this.composedStream = null;
    }
  }

  getComposedStream(): MediaStream | null {
    return this.composedStream;
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  isGPUSupported(): boolean {
    // TEMPORARILY FORCE CPU COMPOSITOR FOR TESTING
    console.log('🚫 GPU Composer DISABLED for CPU testing');
    return false;
    // return this.gl !== null;
  }
}