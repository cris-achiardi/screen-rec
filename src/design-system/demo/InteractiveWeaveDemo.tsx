import React, { useState } from 'react';
import {
  Button,
  Switch,
  Icon,
  ControlPanel,
  ControlGroup,
  cn,
} from '../index';

interface InteractiveWeaveDemoProps {
  className?: string;
}

export const InteractiveWeaveDemo: React.FC<InteractiveWeaveDemoProps> = ({ className }) => {
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [selectedCamera, setSelectedCamera] = useState('off');
  const [selectedMic, setSelectedMic] = useState('default');
  const [cropPreset, setCropPreset] = useState('4:3-landscape');
  const [isRecording, setIsRecording] = useState(false);
  const [speakerNotesEnabled, setSpeakerNotesEnabled] = useState(true);

  const handlePanelToggle = (panelId: string) => {
    setActivePanel(activePanel === panelId ? null : panelId);
  };

  return (
    <div className={cn('flex flex-col items-center gap-8 w-full max-w-7xl', className)}>
      {/* Twisted Thread Logo Animation */}
      <div className="relative" style={{ width: '56px', height: '60px' }}>
        <div className="twisting-strand strand-1"></div>
        <div className="twisting-strand strand-2"></div>
        <div className="twisting-strand strand-3"></div>
        <div className="twisting-strand strand-4"></div>
        <div className="twisting-strand strand-5"></div>
      </div>

      {/* Main UI Container */}
      <div className="flex gap-4 items-start">
        {/* Main Weave UI Panel */}
        <div className="bg-surface-primary border border-border-primary rounded-[20px] w-[280px] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-5">
            <Button variant="ghost" size="icon" className="rounded-m">
              <Icon name="close" />
            </Button>
            <div className="flex-1 text-center text-text-primary font-medium text-ui-label-emphasis">
              weave
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              className={cn(
                'rounded-m',
                activePanel === 'settings' && 'ring-2 ring-brand-primary'
              )}
              onClick={() => handlePanelToggle('settings')}
            >
              <Icon name="settings" />
            </Button>
          </div>
          
          {/* Divider */}
          <div className="border-t border-border-primary" />
          
          {/* Content */}
          <div className="flex flex-col gap-3 p-5">
            {/* Full Screen Button */}
            <Button
              variant="secondary"
              className={cn(
                'justify-start gap-2 w-full h-12 bg-interactive-hover hover:bg-interactive-hover/80',
                activePanel === 'fullscreen' && 'ring-2 ring-brand-primary'
              )}
              onClick={() => handlePanelToggle('fullscreen')}
            >
              <Icon name="fullscreen" />
              <span className="text-ui-button">Full Screen</span>
            </Button>
            
            {/* Camera Button */}
            <Button
              variant="secondary"
              className={cn(
                'justify-start gap-2 w-full h-12 bg-interactive-hover hover:bg-interactive-hover/80',
                activePanel === 'camera' && 'ring-2 ring-brand-primary'
              )}
              onClick={() => handlePanelToggle('camera')}
            >
              <Icon 
                name={selectedCamera === 'off' ? 'videocam_off' : 'videocam'}
                className={selectedCamera === 'off' ? 'text-control-off' : 'text-control-waveform'}
              />
              <span className="flex-1 text-left truncate text-ui-button">
                {selectedCamera === 'off' ? 'Camera Off' : 'Cámara de la MacBook Pro'}
              </span>
            </Button>
            
            {/* Microphone Button */}
            <Button
              variant="secondary"
              className={cn(
                'justify-start gap-2 w-full h-12 bg-interactive-hover hover:bg-interactive-hover/80',
                activePanel === 'microphone' && 'ring-2 ring-brand-primary'
              )}
              onClick={() => handlePanelToggle('microphone')}
            >
              <Icon 
                name={selectedMic === 'off' ? 'mic_off' : 'mic'}
                className={selectedMic === 'off' ? 'text-control-off' : 'text-control-waveform'}
              />
              <span className="flex-1 text-left truncate text-ui-button">
                {selectedMic === 'off' ? 'Mic Off' : 'Default - Micrófono del Macbook Pro'}
              </span>
            </Button>
            
            {/* Notes Button */}
            <Button
              variant="secondary"
              className={cn(
                'justify-start gap-2 w-full h-12 bg-interactive-hover hover:bg-interactive-hover/80',
                activePanel === 'notes' && 'ring-2 ring-brand-primary'
              )}
              onClick={() => handlePanelToggle('notes')}
            >
              <Icon name="speaker_notes" />
              <span className="text-ui-button">Speaker Notes</span>
            </Button>
            
            {/* Start Recording Button */}
            <Button
              variant={isRecording ? "destructive" : "primary"}
              className="w-full h-12"
              onClick={() => setIsRecording(!isRecording)}
            >
              <Icon name={isRecording ? 'stop' : 'play_arrow'} />
              <span className="ml-2 text-ui-button">
                {isRecording ? 'Stop Recording' : 'Start Recording'}
              </span>
            </Button>
            
            {/* Recording limit text */}
            <p className="text-ui-description text-text-disabled text-center font-light">
              10 min recording limit
            </p>
          </div>
        </div>

        {/* Options Panel */}
        {activePanel && (
          <ControlPanel className="w-[280px]">
            {/* Settings Panel */}
            {activePanel === 'settings' && (
              <div className="space-y-4">
                <h3 className="text-ui-label-emphasis text-text-primary mb-4">Settings</h3>
                <div className="space-y-1">
                  {[
                    { icon: 'settings' as const, label: 'Settings' },
                    { icon: 'notifications' as const, label: 'Notifications' },
                    { icon: 'download' as const, label: 'Updates' },
                    { icon: 'bolt' as const, label: 'Quick Start' },
                    { icon: 'info' as const, label: 'About' },
                    { icon: 'help' as const, label: 'Help' },
                    { icon: 'close' as const, label: 'Quit', danger: true }
                  ].map((item, index) => (
                    <Button
                      key={index}
                      variant="ghost"
                      className={cn(
                        'justify-start gap-3 w-full h-auto p-3',
                        item.danger && 'hover:bg-control-off/10'
                      )}
                    >
                      <Icon 
                        name={item.icon} 
                        className={item.danger ? 'text-control-off' : ''} 
                      />
                      <span className={cn(
                        'text-ui-label',
                        item.danger ? 'text-control-off' : 'text-text-primary'
                      )}>
                        {item.label}
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Full Screen Panel */}
            {activePanel === 'fullscreen' && (
              <div className="space-y-4">
                <h3 className="text-ui-label-emphasis text-text-primary mb-4">Full screen</h3>
                <div className="space-y-3">
                  <ControlGroup label="Crop presets">
                    <div className="space-y-1">
                      {[
                        { id: '4:3-landscape', label: '4:3 landscape', icon: 'crop_landscape' as const },
                        { id: '16:9-horizontal', label: '16:9 horizontal', icon: 'crop_16_9' as const },
                        { id: '1:1-square', label: '1:1 square', icon: 'crop_square' as const },
                        { id: '4:5-portrait', label: '4:5 portrait', icon: 'crop_portrait' as const },
                        { id: '9:16-vertical', label: '9:16 vertical', icon: 'crop_rotate' as const }
                      ].map(preset => (
                        <Button
                          key={preset.id}
                          variant="ghost"
                          className={cn(
                            'justify-start gap-3 w-full h-auto p-3',
                            cropPreset === preset.id && 'bg-interactive-selected-bg'
                          )}
                          onClick={() => setCropPreset(preset.id)}
                        >
                          <Icon name={preset.icon} />
                          <span className="text-ui-label text-text-primary">{preset.label}</span>
                        </Button>
                      ))}
                    </div>
                  </ControlGroup>
                  
                  <div className="pt-2 border-t border-border-primary">
                    <ControlGroup label="More">
                      <Button variant="ghost" className="justify-start gap-3 w-full h-auto p-3">
                        <Icon name="videocam" />
                        <span className="text-ui-label text-text-primary">Camera only</span>
                      </Button>
                    </ControlGroup>
                  </div>
                </div>
              </div>
            )}

            {/* Camera Panel */}
            {activePanel === 'camera' && (
              <div className="space-y-4">
                <h3 className="text-ui-label-emphasis text-text-primary mb-4">Camera</h3>
                <div className="space-y-1">
                  {[
                    { id: 'off', label: 'Camera Off', icon: 'videocam_off' as const, color: 'text-control-off' },
                    { id: 'macbook', label: 'Cámara de la MacBook Pro', icon: 'videocam' as const, color: '' },
                    { id: 'phone', label: 'Phone as Camera', icon: 'smartphone' as const, color: 'text-text-disabled' }
                  ].map(camera => (
                    <Button
                      key={camera.id}
                      variant="ghost"
                      className={cn(
                        'justify-start gap-3 w-full h-auto p-3',
                        selectedCamera === camera.id && 'bg-interactive-selected-bg'
                      )}
                      onClick={() => setSelectedCamera(camera.id)}
                    >
                      <Icon name={camera.icon} className={camera.color} />
                      <span className={cn('text-ui-label text-text-primary flex-1 text-left', camera.color)}>
                        {camera.label}
                      </span>
                      {selectedCamera === camera.id && <Icon name="check" className="text-control-waveform" />}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Microphone Panel */}
            {activePanel === 'microphone' && (
              <div className="space-y-4">
                <h3 className="text-ui-label-emphasis text-text-primary mb-4">Microphone</h3>
                <div className="space-y-1">
                  {[
                    { id: 'off', label: 'Mic Off', icon: 'mic_off' as const, color: 'text-control-off' },
                    { id: 'default', label: 'Default - Micrófono del...', icon: 'mic' as const, color: '' },
                    { id: 'usb', label: 'USB Mic', icon: 'usb' as const, color: '' }
                  ].map(mic => (
                    <Button
                      key={mic.id}
                      variant="ghost"
                      className={cn(
                        'justify-start gap-3 w-full h-auto p-3',
                        selectedMic === mic.id && 'bg-interactive-selected-bg'
                      )}
                      onClick={() => setSelectedMic(mic.id)}
                    >
                      <Icon name={mic.icon} className={mic.color} />
                      <span className={cn('text-ui-label text-text-primary flex-1 text-left', mic.color)}>
                        {mic.label}
                      </span>
                      {selectedMic === mic.id && <Icon name="check" className="text-control-waveform" />}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Notes Panel */}
            {activePanel === 'notes' && (
              <div className="space-y-4">
                <h3 className="text-ui-label-emphasis text-text-primary mb-4">Speaker Notes</h3>
                <div className="space-y-1">
                  <Button
                    variant="ghost"
                    className="justify-start gap-3 w-full h-auto p-3 bg-interactive-selected-bg"
                  >
                    <Icon name="speaker_notes" />
                    <span className="text-ui-label text-text-primary flex-1 text-left">Speaker Notes</span>
                    <Icon name="check" className="text-control-waveform" />
                  </Button>
                  <Button variant="ghost" className="justify-start gap-3 w-full h-auto p-3">
                    <Icon name="teleprompter" className="text-text-disabled" />
                    <span className="text-ui-label text-text-disabled">Teleprompter</span>
                  </Button>
                </div>
              </div>
            )}
          </ControlPanel>
        )}
      </div>

      {/* Instructions */}
      <ControlPanel className="max-w-md text-center">
        <div className="space-y-2">
          <p className="text-ui-label-emphasis text-text-primary">🎯 Interactive Demo</p>
          <p className="text-ui-description text-text-primary">
            Click any button in the main UI to see corresponding options appear on the right. 
            This uses the actual Weave design system components and tokens.
          </p>
        </div>
      </ControlPanel>
    </div>
  );
};