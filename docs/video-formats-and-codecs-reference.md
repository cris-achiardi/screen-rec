# Video Formats and Codecs Reference

**ScreenRec Pro - Technical Documentation**  
**Last Updated:** January 27, 2025  
**MediaRecorder API Support Overview**

## Current Implementation

### ✅ **Supported Formats (Currently Implemented)**

#### **WebM Container**
```typescript
'video/webm;codecs=h264,opus'    // H.264 video + Opus audio (hardware accelerated)
'video/webm;codecs=vp9,opus'     // VP9 video + Opus audio (Google's modern codec)
'video/webm;codecs=vp8,opus'     // VP8 video + Opus audio (legacy Google codec)
'video/webm'                     // Default WebM (browser chooses codec)
```

#### **MP4 Container**
```typescript
'video/mp4;codecs=h264,aac'      // H.264 video + AAC audio (industry standard)
'video/mp4'                      // Default MP4 (browser chooses codec)
```

### 🎯 **Current Format Selection Logic**

**Priority Order:**
1. **User-Selected Format First** (MP4 or WebM)
2. **Hardware Acceleration Preferred** (H.264 when available)
3. **Graceful Fallback** (WebM if MP4 fails, VP9→VP8 progression)

**Implementation Location:** `src/renderer/services/ComposedRecordingService.ts`

```typescript
private getBestMimeType(preferredFormat?: 'webm' | 'mp4'): string {
  const webmTypes = [
    'video/webm;codecs=h264,opus',  // Best: Hardware H.264 + Opus
    'video/webm;codecs=vp9,opus',   // Good: Modern VP9 + Opus  
    'video/webm;codecs=vp8,opus',   // OK: Legacy VP8 + Opus
    'video/webm'                    // Fallback: Default WebM
  ];
  
  const mp4Types = [
    'video/mp4;codecs=h264,aac',    // Best: Hardware H.264 + AAC
    'video/mp4'                     // Fallback: Default MP4
  ];
}
```

---

## MediaRecorder API Format Support Matrix

### 🚀 **High Browser Support (Easy to Add)**

#### **Advanced MP4 Codecs**
```typescript
'video/mp4;codecs=avc1.42E01E,mp4a.40.2'  // H.264 Baseline Profile + AAC-LC
'video/mp4;codecs=avc1.64001E,mp4a.40.2'  // H.264 High Profile + AAC-LC
'video/mp4;codecs=avc1.42E01E'             // H.264 Baseline (video only)
'video/mp4;codecs=avc1'                    // Generic H.264 AVC1
```

**Use Cases:**
- Higher quality recordings with specific H.264 profiles
- Better compatibility with older devices/players
- Professional editing workflow optimization

#### **Audio-Only Recording**
```typescript
'audio/webm;codecs=opus'         // High-quality audio (96-320 kbps)
'audio/mp4;codecs=aac'           // Standard audio (compatible)
'audio/webm'                     // Default audio WebM
'audio/mp4'                      // Default audio MP4
```

**Use Cases:**
- Podcast recording
- Audio interviews
- Voice-over capture
- Smaller file sizes for audio-only content

### 🔶 **Medium Browser Support (Emerging)**

#### **Next-Generation Codecs**
```typescript
'video/webm;codecs=av01,opus'    // AV1 video + Opus audio (very efficient)
'video/mp4;codecs=hev1'          // H.265/HEVC video (better compression)
'video/mp4;codecs=av01'          // AV1 in MP4 container
```

**Browser Support:**
- **AV1**: Chrome 70+, Firefox 67+, Edge 79+
- **H.265**: Limited support, mainly Safari/iOS
- **Benefits**: 30-50% better compression than H.264

#### **Alternative Containers**
```typescript
'video/ogg;codecs=theora'        // Open source Theora codec
'video/3gpp'                     // Mobile-optimized format
```

### ❌ **NOT Supported by MediaRecorder**

#### **Desktop Containers**
- ❌ `video/mov` - QuickTime MOV (Apple proprietary)
- ❌ `video/avi` - Audio Video Interleave (Microsoft legacy)
- ❌ `video/mkv` - Matroska container
- ❌ `video/wmv` - Windows Media Video

#### **Raw/Uncompressed**
- ❌ Raw video formats
- ❌ ProRes, DNxHD (professional codecs)
- ❌ Lossless compression formats

**Note:** These formats require post-recording conversion using FFmpeg or similar tools.

---

## Browser Compatibility Matrix

### **Chrome/Electron (Current Platform)**
| Format | Support | Hardware Acceleration | Notes |
|--------|---------|---------------------|--------|
| WebM + H.264 | ✅ Excellent | ✅ Yes | Best choice for quality |
| WebM + VP9 | ✅ Excellent | ⚠️ Limited | Good compression |
| WebM + VP8 | ✅ Excellent | ❌ No | Legacy fallback |
| MP4 + H.264 | ✅ Excellent | ✅ Yes | Universal compatibility |
| WebM + AV1 | 🟡 Chrome 70+ | ⚠️ Limited | Future-proof |
| MP4 + H.265 | ❌ Limited | ⚠️ Limited | Not recommended |

### **Cross-Platform Considerations**
- **macOS**: Excellent H.264 hardware acceleration
- **Windows**: Good H.264 support, varies by GPU
- **Linux**: Software encoding primarily

---

## Implementation Recommendations

### **Phase 1: Current Status ✅**
- ✅ WebM and MP4 format selection
- ✅ Hardware-accelerated H.264 encoding
- ✅ Graceful fallback system
- ✅ User-friendly format selection UI

### **Phase 2: Easy Extensions (1-2 hours)**

#### **Audio-Only Recording**
```typescript
// Add to VideoFormat type
export type VideoFormat = 'webm' | 'mp4' | 'audio-webm' | 'audio-mp4';

// Add to format selection UI
const formats = [
  { value: 'webm', label: 'WEBM', description: 'Video + Audio' },
  { value: 'mp4', label: 'MP4', description: 'Video + Audio' },
  { value: 'audio-webm', label: 'AUDIO (WEBM)', description: 'Audio Only' },
  { value: 'audio-mp4', label: 'AUDIO (MP4)', description: 'Audio Only' }
];
```

#### **High-Quality H.264 Profiles**
```typescript
// Add to getBestMimeType()
const mp4HighQuality = [
  'video/mp4;codecs=avc1.64001E,mp4a.40.2',  // High profile
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',  // Baseline profile
  'video/mp4;codecs=h264,aac'                 // Generic H.264
];
```

### **Phase 3: Advanced Features (4-6 hours)**

#### **AV1 Future-Proofing**
```typescript
// Add AV1 support with detection
const nextGenTypes = [
  'video/webm;codecs=av01,opus',  // AV1 + Opus
  'video/mp4;codecs=av01'         // AV1 + MP4
];

// Check support before offering
const supportsAV1 = MediaRecorder.isTypeSupported('video/webm;codecs=av01,opus');
```

#### **Quality Presets**
```typescript
interface QualityPreset {
  format: VideoFormat;
  mimeType: string;
  bitrate: number;
  description: string;
}

const qualityPresets = [
  { format: 'mp4', mimeType: 'video/mp4;codecs=h264,aac', bitrate: 8000, description: 'High Quality' },
  { format: 'webm', mimeType: 'video/webm;codecs=vp9,opus', bitrate: 6000, description: 'Efficient' },
  { format: 'audio-mp4', mimeType: 'audio/mp4;codecs=aac', bitrate: 192, description: 'Audio Only' }
];
```

---

## File Size and Quality Considerations

### **Codec Efficiency Comparison**
| Codec | Efficiency | File Size (1 min @ 1080p) | Quality | Use Case |
|-------|------------|-------------------------|---------|-----------|
| H.264 | Good | ~50MB | Excellent | Universal compatibility |
| VP9 | Better | ~35MB | Excellent | Modern browsers |
| AV1 | Best | ~25MB | Excellent | Future-proof |
| VP8 | Poor | ~70MB | Good | Legacy fallback |

### **Audio Codec Comparison**
| Codec | Bitrate Range | Quality | Compatibility |
|-------|---------------|---------|---------------|
| AAC | 64-320 kbps | Excellent | Universal |
| Opus | 64-510 kbps | Superior | Modern browsers |
| Vorbis | 64-500 kbps | Good | Open source |

---

## Development Notes

### **Testing Format Support**
```javascript
// Test format support in browser console
const testFormats = [
  'video/webm;codecs=h264,opus',
  'video/mp4;codecs=h264,aac',
  'audio/webm;codecs=opus'
];

testFormats.forEach(format => {
  console.log(`${format}: ${MediaRecorder.isTypeSupported(format) ? '✅' : '❌'}`);
});
```

### **Key Implementation Files**
- `src/renderer/services/ComposedRecordingService.ts` - Format selection logic
- `src/renderer/types/index.ts` - VideoFormat type definition
- `src/renderer/stores/appStore.ts` - Format state management
- `src/renderer/App.tsx` - Format selection UI
- `src/renderer/services/FileService.ts` - File extension handling

### **Performance Considerations**
- **Hardware Acceleration**: Always prioritize H.264 when available
- **Fallback Strategy**: Test formats in order of preference
- **Memory Usage**: Higher quality codecs use more RAM during encoding
- **Real-time Performance**: VP8 may struggle on older hardware

---

## Future Format Expansion Ideas

### **Immediate Opportunities**
1. **Audio-Only Recording** - High demand for podcast/interview use
2. **Quality Presets** - "High", "Medium", "Small File" options
3. **Custom Bitrates** - Advanced user control

### **Long-term Possibilities**
1. **AV1 Support** - When browser support improves (2025-2026)
2. **H.265 Support** - If Safari/iOS adoption increases
3. **Post-Recording Conversion** - FFmpeg.wasm integration for format conversion
4. **Streaming Formats** - RTMP/WebRTC for live streaming

### **Not Recommended**
- Desktop containers (MOV, AVI) - MediaRecorder limitation
- Proprietary codecs - Licensing and compatibility issues
- Raw formats - File size and processing complexity

---

*This document should be updated when new formats are added or browser support changes significantly.*