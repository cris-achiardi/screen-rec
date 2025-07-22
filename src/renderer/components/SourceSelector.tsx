import React, { useState, useEffect } from 'react';
import { Monitor, Square, X, CheckCircle } from 'lucide-react';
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

  const screenSources = sources.filter(isScreenSource);
  const windowSources = sources.filter(source => !isScreenSource(source));

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <h2 className="text-xl font-semibold text-white flex items-center space-x-2">
            <Monitor size={20} />
            <span>Choose Screen or Window to Record</span>
          </h2>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X size={16} className="text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <span className="ml-3 text-gray-400">Loading sources...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-400 mb-4">{error}</p>
              <button
                onClick={loadSources}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Screen Sources */}
              {screenSources.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium text-white mb-4 flex items-center space-x-2">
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
                <div>
                  <h3 className="text-lg font-medium text-white mb-4 flex items-center space-x-2">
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
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-700 bg-gray-850">
          <div className="text-sm text-gray-400">
            {selectedSource && (
              <span>Selected: {selectedSource.name}</span>
            )}
          </div>
          <div className="flex space-x-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!selectedSource}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                selectedSource
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-gray-600 text-gray-400 cursor-not-allowed'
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
          ? 'border-blue-500 bg-blue-500/20'
          : 'border-gray-600 bg-gray-700 hover:border-gray-500 hover:bg-gray-600'
      }`}
    >
      {/* Thumbnail */}
      <div className="aspect-video bg-gray-800 rounded mb-2 overflow-hidden">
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
          <div className="text-gray-400 flex-shrink-0">
            {icon}
          </div>
          <span className="text-sm text-white truncate">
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