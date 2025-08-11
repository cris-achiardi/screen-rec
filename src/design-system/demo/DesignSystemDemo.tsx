import React, { useState } from 'react';
import {
  Button,
  Switch,
  Dropdown,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Icon,
  RecordingControls,
  ControlPanel,
  ControlGroup,
  type DropdownOption,
} from '../index';
import { InteractiveWeaveDemo } from './InteractiveWeaveDemo';

export const DesignSystemDemo: React.FC = () => {
  const [switchValue, setSwitchValue] = useState(false);
  const [dropdownValue, setDropdownValue] = useState('');
  const [tabValue, setTabValue] = useState('design');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const dropdownOptions: DropdownOption[] = [
    { value: '1080p', label: '1080p HD' },
    { value: '4k', label: '4K Ultra HD' },
    { value: '720p', label: '720p HD' },
  ];

  return (
    <div className="min-h-screen bg-surface-primary p-8 text-text-primary">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="text-center">
          <h1 className="text-display-heading font-medium mb-2">Weave Design System</h1>
          <p className="text-ui-description text-text-disabled">
            Design system components based on Figma specifications using Material Symbols icons
          </p>
        </div>

        {/* Interactive Weave Demo */}
        <div className="my-12">
          <h2 className="text-display-heading font-medium mb-6 text-center">Interactive Weave UI</h2>
          <InteractiveWeaveDemo />
        </div>

        {/* Colors Section */}
        <ControlPanel title="Color Palette">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <div className="h-16 w-full rounded-m bg-brand-primary"></div>
              <p className="text-xsmall-indicator">Brand Primary</p>
            </div>
            <div className="space-y-2">
              <div className="h-16 w-full rounded-m bg-brand-hover"></div>
              <p className="text-xsmall-indicator">Brand Hover</p>
            </div>
            <div className="space-y-2">
              <div className="h-16 w-full rounded-m bg-control-waveform"></div>
              <p className="text-xsmall-indicator">Waveform</p>
            </div>
            <div className="space-y-2">
              <div className="h-16 w-full rounded-m bg-control-off"></div>
              <p className="text-xsmall-indicator">Control Off</p>
            </div>
          </div>
        </ControlPanel>

        {/* Typography Section */}
        <ControlPanel title="Typography">
          <div className="space-y-4">
            <div>
              <h2 className="text-display-heading font-medium">Display Heading</h2>
              <p className="text-xsmall-indicator text-text-disabled">20px • Medium</p>
            </div>
            <div>
              <p className="text-ui-button font-medium">UI Button Text</p>
              <p className="text-xsmall-indicator text-text-disabled">16px • Medium</p>
            </div>
            <div>
              <p className="text-ui-label font-light">UI Label</p>
              <p className="text-xsmall-indicator text-text-disabled">16px • Light</p>
            </div>
            <div>
              <p className="text-ui-description font-light text-text-disabled">UI Description</p>
              <p className="text-xsmall-indicator text-text-disabled">14px • Light</p>
            </div>
          </div>
        </ControlPanel>

        {/* Icons Section */}
        <ControlPanel title="Material Symbols Icons">
          <div className="grid grid-cols-6 md:grid-cols-12 gap-4">
            {[
              'play_arrow', 'pause', 'stop', 'mic', 'mic_off', 'videocam',
              'videocam_off', 'settings', 'more_horiz', 'close', 'desktop_mac', 'article'
            ].map((iconName) => (
              <div key={iconName} className="flex flex-col items-center space-y-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-m bg-surface-subtle">
                  <Icon name={iconName as any} size="lg" />
                </div>
                <p className="text-xsmall-indicator text-center">{iconName}</p>
              </div>
            ))}
          </div>
        </ControlPanel>

        {/* Buttons Section */}
        <ControlPanel title="Buttons">
          <div className="flex flex-wrap gap-4">
            <Button variant="primary">Primary Button</Button>
            <Button variant="secondary">Secondary Button</Button>
            <Button variant="ghost">Ghost Button</Button>
            <Button variant="destructive">Destructive Button</Button>
            <Button variant="primary" size="icon">
              <Icon name="settings" />
            </Button>
          </div>
        </ControlPanel>

        {/* Controls Section */}
        <ControlPanel title="Form Controls">
          <div className="space-y-6">
            <ControlGroup label="Switch Control" description="Toggle webcam on/off">
              <div className="flex items-center space-x-3">
                <Switch checked={switchValue} onCheckedChange={setSwitchValue} />
                <span className="text-ui-label">Webcam {switchValue ? 'On' : 'Off'}</span>
              </div>
            </ControlGroup>

            <ControlGroup label="Dropdown" description="Select recording quality">
              <Dropdown
                options={dropdownOptions}
                value={dropdownValue}
                onChange={setDropdownValue}
                placeholder="Select quality..."
                className="w-full max-w-xs"
              />
            </ControlGroup>
          </div>
        </ControlPanel>

        {/* Tabs Section */}
        <ControlPanel title="Navigation Tabs">
          <Tabs value={tabValue} onValueChange={setTabValue}>
            <TabsList>
              <TabsTrigger value="design">Design</TabsTrigger>
              <TabsTrigger value="components">Components</TabsTrigger>
              <TabsTrigger value="tokens">Tokens</TabsTrigger>
            </TabsList>
            <TabsContent value="design">
              <p className="text-ui-description">Design system overview and guidelines.</p>
            </TabsContent>
            <TabsContent value="components">
              <p className="text-ui-description">Reusable UI components and patterns.</p>
            </TabsContent>
            <TabsContent value="tokens">
              <p className="text-ui-description">Design tokens including colors, spacing, and typography.</p>
            </TabsContent>
          </Tabs>
        </ControlPanel>

        {/* Recording Controls Section */}
        <ControlPanel title="Recording Controls">
          <div className="flex justify-center">
            <RecordingControls
              isRecording={isRecording}
              isPaused={isPaused}
              onRecord={() => setIsRecording(true)}
              onPause={() => setIsPaused(!isPaused)}
              onStop={() => {
                setIsRecording(false);
                setIsPaused(false);
              }}
            />
          </div>
        </ControlPanel>
      </div>
    </div>
  );
};