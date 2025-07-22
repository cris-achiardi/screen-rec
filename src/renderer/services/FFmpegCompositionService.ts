import { VideoQuality } from '../types';

interface CompositionOptions {
  webcamPosition: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  webcamSize: 'small' | 'medium' | 'large';
  quality: VideoQuality;
}

export class FFmpegCompositionService {
  private static instance: FFmpegCompositionService;
  
  public static getInstance(): FFmpegCompositionService {
    if (!FFmpegCompositionService.instance) {
      FFmpegCompositionService.instance = new FFmpegCompositionService();
    }
    return FFmpegCompositionService.instance;
  }

  /**
   * Simple fallback: Just save both files with clear naming
   * User can use external tools like FFmpeg, OBS, or video editors to combine them
   */
  async composeOfflineSimple(
    screenBlob: Blob,
    webcamBlob: Blob | undefined,
    options: CompositionOptions,
    baseName: string
  ): Promise<{ 
    screenFile: string; 
    webcamFile?: string; 
    instructions: string 
  }> {
    console.log('💾 Using simple composition strategy - saving separate files for external editing');

    if (!webcamBlob) {
      return {
        screenFile: `${baseName}_screen.webm`,
        instructions: 'Single screen recording saved. No composition needed.'
      };
    }

    // Calculate webcam position for user instructions
    const positionMap = {
      'top-right': 'top-right corner',
      'top-left': 'top-left corner', 
      'bottom-right': 'bottom-right corner',
      'bottom-left': 'bottom-left corner'
    };

    const sizeMap = {
      'small': '12% of screen width',
      'medium': '16% of screen width',
      'large': '20% of screen width'
    };

    const instructions = `
To combine these files manually:

FFMPEG COMMAND:
ffmpeg -i ${baseName}_screen.webm -i ${baseName}_webcam.webm -filter_complex "[1:v]scale=w=iw*0.${options.webcamSize === 'small' ? '12' : options.webcamSize === 'medium' ? '16' : '20'}:h=ih*0.${options.webcamSize === 'small' ? '12' : options.webcamSize === 'medium' ? '16' : '20'} [pip]; [0:v][pip]overlay=${this.getFFmpegPosition(options.webcamPosition)}:format=auto,format=yuv420p[v]" -map "[v]" -map 0:a -c:v libx264 -c:a aac -shortest ${baseName}_composed.mp4

SETTINGS:
- Webcam position: ${positionMap[options.webcamPosition]}
- Webcam size: ${sizeMap[options.webcamSize]}
- Quality: ${options.quality}

ALTERNATIVE TOOLS:
- OBS Studio (free)
- DaVinci Resolve (free) 
- Any video editor that supports picture-in-picture
    `;

    return {
      screenFile: `${baseName}_screen.webm`,
      webcamFile: `${baseName}_webcam.webm`,
      instructions
    };
  }

  private getFFmpegPosition(position: CompositionOptions['webcamPosition']): string {
    // FFmpeg overlay positions (with small margin)
    switch (position) {
      case 'top-right':
        return 'W-w-10:10';
      case 'top-left':
        return '10:10';
      case 'bottom-right':
        return 'W-w-10:H-h-10';
      case 'bottom-left':
        return '10:H-h-10';
      default:
        return 'W-w-10:10';
    }
  }

  /**
   * Generate a simple batch file for Windows users
   */
  generateWindowsBatchFile(screenFile: string, webcamFile: string, outputFile: string, options: CompositionOptions): string {
    return `@echo off
echo Combining screen recording with webcam...
ffmpeg -i "${screenFile}" -i "${webcamFile}" -filter_complex "[1:v]scale=w=iw*0.16:h=ih*0.16 [pip]; [0:v][pip]overlay=${this.getFFmpegPosition(options.webcamPosition)}:format=auto,format=yuv420p[v]" -map "[v]" -map 0:a -c:v libx264 -c:a aac -shortest "${outputFile}"
echo Done! Check ${outputFile}
pause`;
  }

  /**
   * Generate a shell script for macOS/Linux users
   */
  generateShellScript(screenFile: string, webcamFile: string, outputFile: string, options: CompositionOptions): string {
    return `#!/bin/bash
echo "Combining screen recording with webcam..."
ffmpeg -i "${screenFile}" -i "${webcamFile}" -filter_complex "[1:v]scale=w=iw*0.16:h=ih*0.16 [pip]; [0:v][pip]overlay=${this.getFFmpegPosition(options.webcamPosition)}:format=auto,format=yuv420p[v]" -map "[v]" -map 0:a -c:v libx264 -c:a aac -shortest "${outputFile}"
echo "Done! Check ${outputFile}"`;
  }
}