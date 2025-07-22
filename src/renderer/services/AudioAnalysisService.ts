export class AudioAnalysisService {
  private static instance: AudioAnalysisService;

  public static getInstance(): AudioAnalysisService {
    if (!AudioAnalysisService.instance) {
      AudioAnalysisService.instance = new AudioAnalysisService();
    }
    return AudioAnalysisService.instance;
  }

  /**
   * Test microphone audio by creating an analyser and monitoring audio levels
   */
  async testMicrophoneAudio(stream: MediaStream): Promise<{
    hasAudioTrack: boolean;
    isTrackEnabled: boolean;
    isTrackMuted: boolean;
    audioLevels: number[];
    averageLevel: number;
    maxLevel: number;
    isReceivingAudio: boolean;
  }> {
    const audioTracks = stream.getAudioTracks();
    
    if (audioTracks.length === 0) {
      return {
        hasAudioTrack: false,
        isTrackEnabled: false,
        isTrackMuted: false,
        audioLevels: [],
        averageLevel: 0,
        maxLevel: 0,
        isReceivingAudio: false
      };
    }

    const audioTrack = audioTracks[0];
    console.log('🎤 Testing microphone audio:', {
      label: audioTrack.label,
      enabled: audioTrack.enabled,
      muted: audioTrack.muted,
      readyState: audioTrack.readyState,
      constraints: audioTrack.getConstraints(),
      settings: audioTrack.getSettings()
    });

    // Create audio context and analyser
    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    
    analyser.fftSize = 256;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    source.connect(analyser);

    // Monitor audio levels for 3 seconds
    const levels: number[] = [];
    const duration = 3000; // 3 seconds
    const sampleRate = 100; // Sample every 10ms
    const samples = duration / (1000 / sampleRate);

    console.log('🔊 Monitoring microphone audio levels for 3 seconds...');
    console.log('📢 PLEASE SPEAK INTO YOUR MICROPHONE NOW!');

    return new Promise((resolve) => {
      let sampleCount = 0;
      
      const checkAudio = () => {
        analyser.getByteFrequencyData(dataArray);
        
        // Calculate RMS (Root Mean Square) for audio level
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i] * dataArray[i];
        }
        const rms = Math.sqrt(sum / bufferLength);
        levels.push(rms);

        // Log real-time levels
        const levelBar = '█'.repeat(Math.floor(rms / 10));
        console.log(`🎚️ Audio Level: ${rms.toFixed(1).padStart(5)} ${levelBar}`);

        sampleCount++;
        
        if (sampleCount < samples) {
          setTimeout(checkAudio, 1000 / sampleRate);
        } else {
          // Calculate statistics
          const averageLevel = levels.reduce((a, b) => a + b, 0) / levels.length;
          const maxLevel = Math.max(...levels);
          const isReceivingAudio = maxLevel > 5; // Threshold for detecting audio

          console.log('📊 Microphone Audio Test Results:', {
            samples: levels.length,
            averageLevel: averageLevel.toFixed(2),
            maxLevel: maxLevel.toFixed(2),
            isReceivingAudio,
            threshold: '5.0'
          });

          // Cleanup
          source.disconnect();
          analyser.disconnect();
          audioContext.close();

          resolve({
            hasAudioTrack: true,
            isTrackEnabled: audioTrack.enabled,
            isTrackMuted: audioTrack.muted,
            audioLevels: levels,
            averageLevel,
            maxLevel,
            isReceivingAudio
          });
        }
      };

      checkAudio();
    });
  }

  /**
   * Test if multiple audio tracks are interfering with each other
   */
  async testAudioTrackMixing(canvasStream: MediaStream): Promise<{
    totalTracks: number;
    trackDetails: Array<{
      id: string;
      label: string;
      enabled: boolean;
      muted: boolean;
      settings: MediaTrackSettings;
    }>;
    possibleIssues: string[];
  }> {
    const audioTracks = canvasStream.getAudioTracks();
    const trackDetails = audioTracks.map(track => ({
      id: track.id,
      label: track.label,
      enabled: track.enabled,
      muted: track.muted,
      settings: track.getSettings()
    }));

    console.log('🎛️ Audio Track Mixing Analysis:', {
      totalTracks: audioTracks.length,
      trackDetails
    });

    const possibleIssues: string[] = [];

    // Check for common issues
    if (audioTracks.length === 0) {
      possibleIssues.push('No audio tracks found in canvas stream');
    }

    if (audioTracks.length > 2) {
      possibleIssues.push(`Too many audio tracks (${audioTracks.length}) - may cause mixing issues`);
    }

    const mutedTracks = audioTracks.filter(track => track.muted);
    if (mutedTracks.length > 0) {
      possibleIssues.push(`${mutedTracks.length} audio tracks are muted`);
    }

    const disabledTracks = audioTracks.filter(track => !track.enabled);
    if (disabledTracks.length > 0) {
      possibleIssues.push(`${disabledTracks.length} audio tracks are disabled`);
    }

    // Check for duplicate sample rates (can cause issues)
    const sampleRates = trackDetails.map(t => t.settings.sampleRate).filter(Boolean);
    const uniqueRates = [...new Set(sampleRates)];
    if (uniqueRates.length > 1) {
      possibleIssues.push(`Mixed sample rates detected: ${uniqueRates.join(', ')} Hz - may cause audio issues`);
    }

    // Check for very low sample rates
    const lowSampleRates = sampleRates.filter(rate => rate && rate < 44100);
    if (lowSampleRates.length > 0) {
      possibleIssues.push(`Low sample rates detected: ${lowSampleRates.join(', ')} Hz - may affect quality`);
    }

    return {
      totalTracks: audioTracks.length,
      trackDetails,
      possibleIssues
    };
  }

  /**
   * Create a test recording with just microphone to isolate the issue
   */
  async testMicrophoneOnlyRecording(micStream: MediaStream, durationMs: number = 5000): Promise<Blob> {
    console.log('🎤 Starting microphone-only test recording...');
    console.log('📢 SPEAK INTO YOUR MICROPHONE NOW!');

    const recorder = new MediaRecorder(micStream, {
      mimeType: 'video/webm;codecs=vp8,opus',
      audioBitsPerSecond: 256000
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        console.log('✅ Microphone-only test recording completed:', {
          size: `${(blob.size / 1024).toFixed(1)}KB`,
          type: blob.type
        });
        resolve(blob);
      };

      recorder.onerror = (error) => {
        console.error('❌ Microphone test recording failed:', error);
        reject(error);
      };

      recorder.start(100); // Collect data every 100ms
      
      setTimeout(() => {
        recorder.stop();
      }, durationMs);
    });
  }

  /**
   * Compare audio levels between separate streams and composed stream
   */
  async compareAudioLevels(
    micStream: MediaStream, 
    screenStream: MediaStream, 
    composedStream: MediaStream
  ): Promise<{
    microphoneLevel: number;
    screenLevel: number;
    composedLevel: number;
    analysis: string[];
  }> {
    console.log('📊 Comparing audio levels across streams...');

    const testStream = async (stream: MediaStream, name: string): Promise<number> => {
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      
      analyser.fftSize = 256;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      source.connect(analyser);

      return new Promise((resolve) => {
        let samples = 0;
        let totalLevel = 0;
        const maxSamples = 30; // 1 second at ~30fps

        const measure = () => {
          analyser.getByteFrequencyData(dataArray);
          
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i] * dataArray[i];
          }
          const rms = Math.sqrt(sum / bufferLength);
          totalLevel += rms;
          samples++;

          if (samples < maxSamples) {
            setTimeout(measure, 33); // ~30fps
          } else {
            const avgLevel = totalLevel / samples;
            console.log(`🎚️ ${name} average level: ${avgLevel.toFixed(2)}`);
            
            source.disconnect();
            analyser.disconnect();
            audioContext.close();
            resolve(avgLevel);
          }
        };

        measure();
      });
    };

    const [micLevel, screenLevel, composedLevel] = await Promise.all([
      testStream(micStream, 'Microphone'),
      testStream(screenStream, 'Screen'),
      testStream(composedStream, 'Composed')
    ]);

    const analysis: string[] = [];
    
    if (micLevel < 1) {
      analysis.push('⚠️ Microphone level very low - may indicate muted/disabled microphone');
    }
    
    if (composedLevel < Math.max(micLevel, screenLevel) * 0.5) {
      analysis.push('⚠️ Composed stream level significantly lower than source streams');
    }

    if (Math.abs(composedLevel - screenLevel) < 2 && micLevel > 5) {
      analysis.push('⚠️ Composed stream level matches screen-only - microphone may not be mixed in');
    }

    return {
      microphoneLevel: micLevel,
      screenLevel: screenLevel,
      composedLevel: composedLevel,
      analysis
    };
  }
}