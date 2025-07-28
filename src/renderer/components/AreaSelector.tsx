import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Square, RectangleHorizontal, RectangleVertical, Maximize2 } from 'lucide-react';

interface AreaSelectorProps {
  isVisible: boolean;
  onAreaSelected: (area: AreaSelection) => void;
  onCancel: () => void;
  screenBounds: ScreenBounds;
}

interface AreaSelection {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio: string;
  displayId: string;
}

interface ScreenBounds {
  width: number;
  height: number;
  displayId: string;
}

type AspectRatioPreset = {
  id: string;
  name: string;
  ratio: number; // width/height
  icon: React.ReactNode;
};

const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  {
    id: 'square',
    name: 'Square (1:1)',
    ratio: 1,
    icon: <Square size={20} />
  },
  {
    id: 'horizontal',
    name: 'Horizontal (16:9)',
    ratio: 16/9,
    icon: <RectangleHorizontal size={20} />
  },
  {
    id: 'vertical',
    name: 'Vertical (9:16)',
    ratio: 9/16,
    icon: <RectangleVertical size={20} />
  },
  {
    id: 'custom',
    name: 'Custom',
    ratio: 0, // 0 means free-form
    icon: <Maximize2 size={20} />
  }
];

const SNAP_THRESHOLD = 0.1; // How close to a preset ratio to auto-snap

export const AreaSelector: React.FC<AreaSelectorProps> = ({
  isVisible,
  onAreaSelected,
  onCancel,
  screenBounds
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('horizontal');
  const [selectionArea, setSelectionArea] = useState<AreaSelection>({
    x: Math.round(screenBounds.width * 0.25),
    y: Math.round(screenBounds.height * 0.25),
    width: Math.round(screenBounds.width * 0.5),
    height: Math.round(screenBounds.height * 0.5),
    aspectRatio: 'horizontal',
    displayId: screenBounds.displayId
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<string>('');
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [initialArea, setInitialArea] = useState<AreaSelection | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);

  // Initialize selection area based on preset
  useEffect(() => {
    if (!isVisible) return;
    
    const preset = ASPECT_RATIO_PRESETS.find(p => p.id === selectedPreset);
    if (!preset || preset.ratio === 0) return; // Skip for custom

    const maxWidth = screenBounds.width * 0.8;
    const maxHeight = screenBounds.height * 0.8;
    
    let newWidth: number, newHeight: number;
    
    if (preset.ratio > 1) {
      // Landscape
      newWidth = Math.min(maxWidth, 800);
      newHeight = newWidth / preset.ratio;
    } else {
      // Portrait or square
      newHeight = Math.min(maxHeight, 600);
      newWidth = newHeight * preset.ratio;
    }

    setSelectionArea(prev => ({
      ...prev,
      x: Math.round((screenBounds.width - newWidth) / 2),
      y: Math.round((screenBounds.height - newHeight) / 2),
      width: Math.round(newWidth),
      height: Math.round(newHeight),
      aspectRatio: selectedPreset
    }));
  }, [selectedPreset, screenBounds, isVisible]);

  // Handle mouse down on selection area (for dragging)
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setInitialArea({ ...selectionArea });
  }, [selectionArea]);

  // Handle mouse down on resize handles
  const handleResizeMouseDown = useCallback((e: React.MouseEvent, handle: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    setResizeHandle(handle);
    setDragStart({ x: e.clientX, y: e.clientY });
    setInitialArea({ ...selectionArea });
  }, [selectionArea]);

  // Handle mouse move during drag or resize
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if ((!isDragging && !isResizing) || !initialArea) return;

    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;

    if (isDragging) {
      // Handle dragging the entire selection
      const newX = Math.max(0, Math.min(
        screenBounds.width - initialArea.width,
        initialArea.x + deltaX
      ));
      const newY = Math.max(0, Math.min(
        screenBounds.height - initialArea.height,
        initialArea.y + deltaY
      ));

      setSelectionArea(prev => ({
        ...prev,
        x: newX,
        y: newY
      }));
    } else if (isResizing) {
      // Handle resizing based on which handle is being dragged
      let newX = initialArea.x;
      let newY = initialArea.y;
      let newWidth = initialArea.width;
      let newHeight = initialArea.height;

      switch (resizeHandle) {
        case 'nw': // Top-left
          newX = Math.max(0, initialArea.x + deltaX);
          newY = Math.max(0, initialArea.y + deltaY);
          newWidth = initialArea.width - (newX - initialArea.x);
          newHeight = initialArea.height - (newY - initialArea.y);
          break;
        case 'ne': // Top-right
          newY = Math.max(0, initialArea.y + deltaY);
          newWidth = Math.min(screenBounds.width - initialArea.x, initialArea.width + deltaX);
          newHeight = initialArea.height - (newY - initialArea.y);
          break;
        case 'sw': // Bottom-left
          newX = Math.max(0, initialArea.x + deltaX);
          newWidth = initialArea.width - (newX - initialArea.x);
          newHeight = Math.min(screenBounds.height - initialArea.y, initialArea.height + deltaY);
          break;
        case 'se': // Bottom-right
          newWidth = Math.min(screenBounds.width - initialArea.x, initialArea.width + deltaX);
          newHeight = Math.min(screenBounds.height - initialArea.y, initialArea.height + deltaY);
          break;
        case 'n': // Top
          newY = Math.max(0, initialArea.y + deltaY);
          newHeight = initialArea.height - (newY - initialArea.y);
          break;
        case 's': // Bottom
          newHeight = Math.min(screenBounds.height - initialArea.y, initialArea.height + deltaY);
          break;
        case 'w': // Left
          newX = Math.max(0, initialArea.x + deltaX);
          newWidth = initialArea.width - (newX - initialArea.x);
          break;
        case 'e': // Right
          newWidth = Math.min(screenBounds.width - initialArea.x, initialArea.width + deltaX);
          break;
      }

      // Ensure minimum size
      const minSize = 50;
      if (newWidth < minSize) {
        newWidth = minSize;
        if (resizeHandle.includes('w')) newX = initialArea.x + initialArea.width - minSize;
      }
      if (newHeight < minSize) {
        newHeight = minSize;
        if (resizeHandle.includes('n')) newY = initialArea.y + initialArea.height - minSize;
      }

      // Ensure stays within bounds
      if (newX + newWidth > screenBounds.width) {
        newWidth = screenBounds.width - newX;
      }
      if (newY + newHeight > screenBounds.height) {
        newHeight = screenBounds.height - newY;
      }

      setSelectionArea(prev => ({
        ...prev,
        x: newX,
        y: newY,
        width: newWidth,
        height: newHeight
      }));
    }
  }, [isDragging, isResizing, dragStart, initialArea, screenBounds, resizeHandle]);

  // Handle mouse up to end drag or resize
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(false);
    setResizeHandle('');
    setDragStart({ x: 0, y: 0 });
    setInitialArea(null);
  }, []);

  // Set up mouse event listeners
  useEffect(() => {
    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizing, handleMouseMove, handleMouseUp]);

  // Smart snapping to aspect ratios
  const checkAndSnapToRatio = useCallback((width: number, height: number): { width: number; height: number; preset: string } => {
    const currentRatio = width / height;
    
    for (const preset of ASPECT_RATIO_PRESETS) {
      if (preset.ratio === 0) continue; // Skip custom
      
      const diff = Math.abs(currentRatio - preset.ratio);
      const threshold = SNAP_THRESHOLD * preset.ratio;
      
      if (diff < threshold) {
        // Snap to this ratio
        const newHeight = width / preset.ratio;
        return {
          width,
          height: Math.round(newHeight),
          preset: preset.id
        };
      }
    }
    
    return { width, height, preset: 'custom' };
  }, []);

  const handleConfirm = () => {
    onAreaSelected(selectionArea);
  };

  const handlePresetChange = (presetId: string) => {
    setSelectedPreset(presetId);
  };

  const formatDimensions = (width: number, height: number) => {
    return `${width}×${height}`;
  };

  const getAspectRatioDisplay = (width: number, height: number) => {
    const ratio = width / height;
    const preset = ASPECT_RATIO_PRESETS.find(p => Math.abs(p.ratio - ratio) < 0.01);
    return preset ? preset.name : `${(ratio).toFixed(2)}:1`;
  };

  if (!isVisible) return null;

  return (
    <div 
      ref={overlayRef}
      className="fixed inset-0 z-50 cursor-crosshair"
      style={{ width: screenBounds.width, height: screenBounds.height }}
    >
      {/* Dark overlay outside selection area */}
      <div 
        className="absolute inset-0 bg-black/50"
        style={{
          clipPath: `polygon(0% 0%, 0% 100%, ${selectionArea.x}px 100%, ${selectionArea.x}px ${selectionArea.y}px, ${selectionArea.x + selectionArea.width}px ${selectionArea.y}px, ${selectionArea.x + selectionArea.width}px ${selectionArea.y + selectionArea.height}px, ${selectionArea.x}px ${selectionArea.y + selectionArea.height}px, ${selectionArea.x}px 100%, 100% 100%, 100% 0%)`
        }}
      />
      
      {/* Selection rectangle */}
      <div
        className={`absolute bg-white/20 backdrop-blur-sm ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          left: selectionArea.x,
          top: selectionArea.y,
          width: selectionArea.width,
          height: selectionArea.height,
          border: '2px dashed #9CA3AF',
          borderRadius: '4px'
        }}
        onMouseDown={handleMouseDown}
      >
        {/* Corner resize handles */}
        <div 
          className="absolute -top-2 -left-2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-nw-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'nw')}
        />
        <div 
          className="absolute -top-2 -right-2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-ne-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'ne')}
        />
        <div 
          className="absolute -bottom-2 -left-2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-sw-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'sw')}
        />
        <div 
          className="absolute -bottom-2 -right-2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-se-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'se')}
        />
        
        {/* Side resize handles */}
        <div 
          className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-n-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'n')}
        />
        <div 
          className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-s-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 's')}
        />
        <div 
          className="absolute -left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-w-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'w')}
        />
        <div 
          className="absolute -right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-gray-400 border-2 border-white rounded-full cursor-e-resize shadow-md" 
          onMouseDown={(e) => handleResizeMouseDown(e, 'e')}
        />
        
        {/* Center info display */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-black/80 text-white px-3 py-1 rounded text-sm font-medium shadow-lg">
            {formatDimensions(selectionArea.width, selectionArea.height)}
            <div className="text-xs text-gray-300 text-center">
              {getAspectRatioDisplay(selectionArea.width, selectionArea.height)}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Control Panel - positioned outside selection area */}
      <div 
        className="absolute bg-white rounded-xl shadow-2xl p-4 min-w-80 border"
        style={{
          top: Math.max(20, selectionArea.y - 120),
          left: Math.max(20, Math.min(screenBounds.width - 340, selectionArea.x))
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Select Recording Area</h3>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={16} className="text-gray-600" />
          </button>
        </div>

        {/* Format Presets */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Format Presets
          </label>
          <div className="grid grid-cols-4 gap-2">
            {ASPECT_RATIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => handlePresetChange(preset.id)}
                className={`p-3 rounded-lg border-2 transition-all duration-200 flex flex-col items-center space-y-1 ${
                  selectedPreset === preset.id
                    ? 'border-blue-500 bg-blue-50 text-blue-600'
                    : 'border-gray-300 bg-white hover:border-gray-400 hover:bg-gray-50 text-gray-700'
                }`}
              >
                <div className="flex items-center justify-center h-8">
                  {preset.icon}
                </div>
                <span className="text-xs font-medium text-center leading-tight">
                  {preset.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Current Selection Info */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg border">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Dimensions:</span>
              <div className="text-gray-900 font-medium">
                {formatDimensions(selectionArea.width, selectionArea.height)}
              </div>
            </div>
            <div>
              <span className="text-gray-600">Aspect Ratio:</span>
              <div className="text-gray-900 font-medium">
                {getAspectRatioDisplay(selectionArea.width, selectionArea.height)}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
          >
            Start Recording
          </button>
        </div>
      </div>
    </div>
  );
};

export default AreaSelector;