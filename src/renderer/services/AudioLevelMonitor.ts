import { EventEmitter } from 'events';
import { AudioLevels } from '../../types/RecordingUI';

export class AudioLevelMonitor extends EventEmitter {
  private analyserMic: AnalyserNode | null = null;
  private analyserSystem: AnalyserNode | null = null;
  private animationFrame: number | null = null;
  private isMonitoring = false;
  private lastLevels: AudioLevels | null = null;
  private getMutedStateCallback: (() => { micMuted: boolean; systemMuted: boolean }) | null = null;
  
  // Performance optimization constants
  private readonly UPDATE_INTERVAL = 1000 / 30; // 30 FPS
  private lastUpdateTime = 0;

  start(
    audioContext: AudioContext, 
    systemGain: GainNode, 
    micGain: GainNode, 
    getMutedStateCallback?: () => { micMuted: boolean; systemMuted: boolean }
  ): void {
    if (this.isMonitoring) {
      console.warn('⚠️ AudioLevelMonitor already monitoring');
      return;
    }

    try {
      console.log('🎛️ Starting audio level monitoring');

      // Store the muted state callback
      this.getMutedStateCallback = getMutedStateCallback || null;

      // Create analysers for audio level monitoring
      this.analyserMic = audioContext.createAnalyser();
      this.analyserSystem = audioContext.createAnalyser();

      // Configure analysers for responsive audio visualization
      this.analyserMic.fftSize = 256;
      this.analyserSystem.fftSize = 256;
      this.analyserMic.smoothingTimeConstant = 0.3; // More responsive - faster decay
      this.analyserSystem.smoothingTimeConstant = 0.3; // More responsive - faster decay

      // Connect to gain nodes
      micGain.connect(this.analyserMic);
      systemGain.connect(this.analyserSystem);

      this.isMonitoring = true;
      this.startMonitoringLoop();

      console.log('✅ Audio level monitoring started');
    } catch (error) {
      console.error('❌ Failed to start audio monitoring:', error);
      this.stop();
    }
  }

  private startMonitoringLoop(): void {
    const monitor = (currentTime: number) => {
      if (!this.isMonitoring) return;

      try {
        // Throttle updates to 30 FPS for performance
        if (currentTime - this.lastUpdateTime >= this.UPDATE_INTERVAL) {
          const micLevel = this.getAudioLevel(this.analyserMic);
          const systemLevel = this.getAudioLevel(this.analyserSystem);

          // Only emit if levels changed significantly
          if (this.shouldUpdateLevels(micLevel, systemLevel)) {
            // Get muted state from callback if available, otherwise fallback to level-based detection
            const mutedState = this.getMutedStateCallback ? 
              this.getMutedStateCallback() : 
              { micMuted: this.checkIfMuted(micLevel), systemMuted: this.checkIfMuted(systemLevel) };
            
            const levels: AudioLevels = {
              mic: micLevel,
              system: systemLevel,
              micMuted: mutedState.micMuted,
              systemMuted: mutedState.systemMuted
            };

            this.emit('levels-update', levels);
            this.lastLevels = levels;
          }

          this.lastUpdateTime = currentTime;
        }

        this.animationFrame = requestAnimationFrame(monitor);
      } catch (error) {
        console.error('❌ Error in audio monitoring loop:', error);
        this.stop();
      }
    };

    this.animationFrame = requestAnimationFrame(monitor);
  }

  private getAudioLevel(analyser: AnalyserNode | null): number {
    if (!analyser) return 0;

    try {
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      analyser.getByteFrequencyData(dataArray);

      // Calculate RMS (Root Mean Square) with sensitivity boost
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        const value = dataArray[i] / 255;
        sum += value * value;
      }

      const rms = Math.sqrt(sum / bufferLength);
      
      // Apply noise gate and sensitivity boost for better visualization
      // Filter out background noise at low volumes
      if (rms < 0.06) return 0; // Very strong noise gate - eliminate background noise
      
      // Apply moderate sensitivity boost for better visualization
      let sensitiveLevel = rms * 3; // 3x sensitivity boost
      sensitiveLevel = Math.pow(sensitiveLevel, 0.6); // Compression for smoother response
      
      return Math.min(sensitiveLevel, 1); // Normalize to 0-1
    } catch (error) {
      console.warn('⚠️ Error getting audio level:', error);
      return 0;
    }
  }

  private shouldUpdateLevels(micLevel: number, systemLevel: number): boolean {
    if (!this.lastLevels) return true;
    
    const threshold = 0.05; // 5% change threshold
    return Math.abs(this.lastLevels.mic - micLevel) > threshold ||
           Math.abs(this.lastLevels.system - systemLevel) > threshold;
  }

  private checkIfMuted(level: number): boolean {
    // Consider very low levels as muted
    return level < 0.01;
  }

  stop(): void {
    console.log('🛑 Stopping audio level monitoring');
    
    this.isMonitoring = false;
    
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    // Disconnect analysers
    if (this.analyserMic) {
      try {
        this.analyserMic.disconnect();
      } catch (error) {
        console.warn('⚠️ Error disconnecting mic analyser:', error);
      }
      this.analyserMic = null;
    }

    if (this.analyserSystem) {
      try {
        this.analyserSystem.disconnect();
      } catch (error) {
        console.warn('⚠️ Error disconnecting system analyser:', error);
      }
      this.analyserSystem = null;
    }

    this.lastLevels = null;
    this.lastUpdateTime = 0;
    this.getMutedStateCallback = null;

    console.log('✅ Audio level monitoring stopped');
  }

  // Get current levels without emitting events (useful for debugging)
  getCurrentLevels(): AudioLevels | null {
    if (!this.isMonitoring || !this.analyserMic || !this.analyserSystem) {
      return null;
    }

    const micLevel = this.getAudioLevel(this.analyserMic);
    const systemLevel = this.getAudioLevel(this.analyserSystem);

    // Get muted state from callback if available, otherwise fallback to level-based detection
    const mutedState = this.getMutedStateCallback ? 
      this.getMutedStateCallback() : 
      { micMuted: this.checkIfMuted(micLevel), systemMuted: this.checkIfMuted(systemLevel) };

    return {
      mic: micLevel,
      system: systemLevel,
      micMuted: mutedState.micMuted,
      systemMuted: mutedState.systemMuted
    };
  }

  // Check if monitoring is active
  isActive(): boolean {
    return this.isMonitoring;
  }

  // Reset monitoring (useful for reconnection scenarios)
  reset(): void {
    console.log('🔄 Resetting audio level monitoring');
    this.stop();
    this.removeAllListeners();
    this.getMutedStateCallback = null;
  }
}