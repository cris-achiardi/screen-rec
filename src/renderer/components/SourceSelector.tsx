import React, { useState, useEffect } from 'react';
import { Monitor, Square, X, CheckCircle, Crop } from 'lucide-react';
import { DesktopSource } from '../types';

interface SourceSelectorProps {
  isVisible: boolean;
  onSourceSelected: (source: DesktopSource) => void;
  onCancel: () => void;
}

export const SourceSelector: React.FC<SourceSelectorProps> = ({
  isVisible,
  onSourceSelected,
  onCancel,
}) => {
  const [sources, setSources] = useState<DesktopSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSource, setSelectedSource] = useState<DesktopSource | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isVisible) {
      loadSources();
    }
  }, [isVisible]);

  const loadSources = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const availableSources = await window.electronAPI.getDesktopSources();
      setSources(availableSources);
      
      // Auto-select the first screen source as default
      const defaultSource = availableSources.find(source => 
        source.id.startsWith('screen:') || 
        source.name.includes('Entire Screen') ||
        source.name.includes('Screen 1')
      ) || availableSources[0];
      
      setSelectedSource(defaultSource);
    } catch (err) {
      setError('Failed to load screen sources. Please try again.');
      console.error('Error loading sources:', err);
    } finally {
      setLoading(false);
    }
  };

  const isScreenSource = (source: DesktopSource): boolean => {
    return source.id.startsWith('screen:') || 
           source.name.includes('Entire Screen') ||
           source.name.includes('Screen') ||
           source.name.includes('Display');
  };

  const handleConfirm = () => {
    if (selectedSource) {
      onSourceSelected(selectedSource);
    }
  };

  const handleCustomAreaClick = async () => {
    try {
      console.log('🎯 Opening area selector window...');
      console.log('🔧 About to call createAreaSelector via electronAPI');
      const result = await window.electronAPI.createAreaSelector();
      console.log('✅ createAreaSelector call completed with result:', result);
    } catch (error) {
      console.error('❌ Failed to open area selector:', error);
      setError('Failed to open area selector');
    }
  };

  // Listen for area selection results
  useEffect(() => {
    const { ipcRenderer } = window.require('electron');
    console.log('🔧 Setting up IPC listeners for area selection results');

    const handleAreaSelectionComplete = (event: any, areaData: any) => {
      console.log('📐 Area selection completed:', areaData);
      console.log('🔍 Event object:', event);
      console.log('🔍 This handler was called - checking if this is from fresh selection or cached data');
      
      // TEMPORARY FIX: Add menu bar offset to coordinates since area selector isn't working properly
      // The coordinates are coming without the work area offset being applied
      const menuBarHeight = 38; // Approximate macOS menu bar height
      const fixedX = areaData.x;
      const fixedY = areaData.y + menuBarHeight;
      
      console.log('🔧 TEMPORARY COORDINATE FIX:');
      console.log(`  - Original coords: (${areaData.x}, ${areaData.y})`);
      console.log(`  - Fixed coords: (${fixedX}, ${fixedY}) [added ${menuBarHeight}px menu bar offset]`);
      
      // Create a custom DesktopSource for the selected area with fixed coordinates
      const customSource: DesktopSource = {
        id: `custom-area:${areaData.displayId}:${fixedX}:${fixedY}:${areaData.width}:${areaData.height}`,
        name: `Custom Area (${areaData.width}×${areaData.height})`,
        thumbnail: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYwIiBoZWlnaHQ9IjkwIiB2aWV3Qm94PSIwIDAgMTYwIDkwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxNjAiIGhlaWdodD0iOTAiIGZpbGw9IiM0QjVCNjMiLz48cGF0aCBkPSJNNzAuNSA0NS41TDg5LjUgNDUuNSIgc3Ryb2tlPSIjOTQ5RUE0IiBzdHJva2Utd2lkdGg9IjIiLz48cGF0aCBkPSJNODAgMzZMODAgNTUiIHN0cm9rZT0iIzk0OUVBNCIgc3Ryb2tlLXdpZHRoPSIyIi8+PC9zdmc+',
        display_id: areaData.displayId,
        area: {
          x: fixedX,
          y: fixedY,
          width: areaData.width,
          height: areaData.height
        }
      };
      
      onSourceSelected(customSource);
    };

    const handleAreaSelectionCancelled = () => {
      console.log('❌ Area selection cancelled');
      // Just return to source selector, don't need to do anything special
    };

    ipcRenderer.on('area-selector:selection-complete', handleAreaSelectionComplete);
    ipcRenderer.on('area-selector:cancelled', handleAreaSelectionCancelled);

    return () => {
      ipcRenderer.removeListener('area-selector:selection-complete', handleAreaSelectionComplete);
      ipcRenderer.removeListener('area-selector:cancelled', handleAreaSelectionCancelled);
    };
  }, [onSourceSelected]);

  const screenSources = sources.filter(isScreenSource);
  const windowSources = sources.filter(source => !isScreenSource(source));

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800 flex items-center space-x-2">
            <Monitor size={20} />
            <span>Choose Screen or Window to Record</span>
          </h2>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={16} className="text-gray-600" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh] bg-white">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <span className="ml-3 text-gray-600">Loading sources...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-600 mb-4">{error}</p>
              <button
                onClick={loadSources}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Screen Sources */}
              {screenSources.length > 0 && (
                <div className="bg-white p-4 rounded-lg">
                  <h3 className="text-lg font-medium text-gray-800 mb-4 flex items-center space-x-2">
                    <Monitor size={16} />
                    <span>Screens & Displays</span>
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {screenSources.map((source) => (
                      <SourceCard
                        key={source.id}
                        source={source}
                        isSelected={selectedSource?.id === source.id}
                        onClick={() => setSelectedSource(source)}
                        icon={<Monitor size={16} />}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Window Sources */}
              {windowSources.length > 0 && (
                <div className="bg-white p-4 rounded-lg">
                  <h3 className="text-lg font-medium text-gray-800 mb-4 flex items-center space-x-2">
                    <Square size={16} />
                    <span>Application Windows</span>
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-64 overflow-y-auto">
                    {windowSources.map((source) => (
                      <SourceCard
                        key={source.id}
                        source={source}
                        isSelected={selectedSource?.id === source.id}
                        onClick={() => setSelectedSource(source)}
                        icon={<Square size={16} />}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Frame Section */}
              <div className="bg-white p-4 rounded-lg">
                <h3 className="text-lg font-medium text-gray-800 mb-4 flex items-center space-x-2">
                  <Crop size={16} />
                  <span>Custom Recording Area</span>
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  <button
                    onClick={handleCustomAreaClick}
                    className="p-4 rounded-lg border-2 border-gray-300 bg-white hover:border-gray-400 hover:bg-gray-50 transition-all duration-200 text-left"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="text-gray-600">
                        <Crop size={20} />
                      </div>
                      <div>
                        <div className="text-gray-800 font-medium">Select Custom Area</div>
                        <div className="text-sm text-gray-600">Choose specific screen area with format presets</div>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200 bg-gray-50">
          <div className="text-sm text-gray-600">
            {selectedSource && (
              <span>Selected: {selectedSource.name}</span>
            )}
          </div>
          <div className="flex space-x-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!selectedSource}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                selectedSource
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              Start Recording
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SourceCardProps {
  source: DesktopSource;
  isSelected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}

const SourceCard: React.FC<SourceCardProps> = ({ source, isSelected, onClick, icon }) => {
  return (
    <button
      onClick={onClick}
      className={`relative p-3 rounded-lg border-2 transition-all duration-200 text-left ${
        isSelected
          ? 'border-blue-500 bg-blue-50'
          : 'border-gray-300 bg-white hover:border-gray-400 hover:bg-gray-50'
      }`}
    >
      {/* Thumbnail */}
      <div className="aspect-video bg-gray-100 rounded mb-2 overflow-hidden">
        <img
          src={source.thumbnail}
          alt={source.name}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>
      
      {/* Source Info */}
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-2 min-w-0 flex-1">
          <div className="text-gray-600 flex-shrink-0">
            {icon}
          </div>
          <span className="text-sm text-gray-800 truncate">
            {source.name}
          </span>
        </div>
        
        {isSelected && (
          <CheckCircle size={16} className="text-blue-500 flex-shrink-0 ml-1" />
        )}
      </div>
    </button>
  );
};

export default SourceSelector;