# Weave Design System

A complete design system extracted from Figma specifications, built for the Weave project rebuild using React, TypeScript, and Tailwind CSS.

## Overview

This design system provides:
- **Design tokens** extracted from Figma variables
- **Reusable components** based on the component library
- **Material Symbols icons** integration
- **Tailwind CSS** configuration with custom design tokens

## Quick Start

```tsx
import { Button, Switch, Icon, ControlPanel } from './design-system';

function MyComponent() {
  return (
    <ControlPanel title="Settings">
      <div className="flex items-center gap-4">
        <Switch checked={true} onCheckedChange={() => {}} />
        <Button variant="primary">
          <Icon name="play_arrow" />
          Start Recording
        </Button>
      </div>
    </ControlPanel>
  );
}
```

## Design Tokens

### Colors
- **Brand**: Primary (#5146e6), Hover (#401aca)
- **Text**: Primary (#ffffff), Inverted (#111111), Disabled (#ffffff66)
- **Surface**: Primary (#1e1e1ee5), Subtle (#ffffff33), Ghost (#1111111a)
- **Interactive**: Hover (#111111), Selected background (#5146e666)
- **Control**: Waveform (#26e589), Off (#ef1313)

### Typography
- **Font Family**: Lexend Deca
- **Weights**: Light (300), Medium (500)
- **Sizes**: Display heading (20px), UI button (16px), UI label (16px), Description (14px), Small indicator (12px)

### Spacing
Scale: 0px, 2px, 4px, 8px, 12px, 16px, 24px, 32px

### Border Radius
- Small: 8px
- Medium: 12px

## Components

### Button
```tsx
<Button variant="primary" size="default">Click me</Button>
<Button variant="secondary" size="icon"><Icon name="settings" /></Button>
```

Variants: `primary`, `secondary`, `ghost`, `destructive`
Sizes: `default`, `sm`, `lg`, `icon`

### Switch
```tsx
<Switch checked={isOn} onCheckedChange={setIsOn} />
```

### Dropdown
```tsx
<Dropdown 
  options={[
    { value: 'option1', label: 'Option 1' },
    { value: 'option2', label: 'Option 2' }
  ]}
  value={selected}
  onChange={setSelected}
/>
```

### Tabs
```tsx
<Tabs value={activeTab} onValueChange={setActiveTab}>
  <TabsList>
    <TabsTrigger value="tab1">Tab 1</TabsTrigger>
    <TabsTrigger value="tab2">Tab 2</TabsTrigger>
  </TabsList>
  <TabsContent value="tab1">Content 1</TabsContent>
  <TabsContent value="tab2">Content 2</TabsContent>
</Tabs>
```

### Icon (Material Symbols)
```tsx
<Icon name="play_arrow" size="md" variant="outlined" />
```

Sizes: `sm`, `md`, `lg`, `xl`
Variants: `outlined`, `filled`, `rounded`, `sharp`

### Recording Controls
```tsx
<RecordingControls
  isRecording={false}
  isPaused={false}
  onRecord={() => {}}
  onPause={() => {}}
  onStop={() => {}}
/>
```

### Control Panel
```tsx
<ControlPanel title="Settings">
  <ControlGroup label="Video Quality" description="Choose recording quality">
    <Dropdown options={qualityOptions} />
  </ControlGroup>
</ControlPanel>
```

## Tailwind Configuration

The design system extends Tailwind with custom:
- Colors matching Figma variables
- Typography scales with Lexend Deca font
- Spacing scale
- Border radius tokens
- Font weight classes

## Demo

See `src/design-system/demo/DesignSystemDemo.tsx` for a complete showcase of all components and design tokens.

## File Structure

```
src/design-system/
├── index.ts              # Main exports
├── tokens.ts             # Design tokens
├── utils.ts              # Utility functions
├── components/           # Component library
│   ├── Button.tsx
│   ├── Switch.tsx
│   ├── Dropdown.tsx
│   ├── Tabs.tsx
│   ├── Icon.tsx
│   ├── RecordingControls.tsx
│   └── ControlPanel.tsx
├── demo/
│   └── DesignSystemDemo.tsx
└── README.md            # This file
```

## Dependencies

The design system uses:
- `class-variance-authority` - Component variants
- `clsx` - Conditional classes
- `tailwind-merge` - Tailwind class merging
- Material Symbols fonts (loaded via Google Fonts)
- Lexend Deca font (loaded via Google Fonts)