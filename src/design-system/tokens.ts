/**
 * Weave Design System Tokens
 * Generated from Figma design system variables
 */

// Color tokens
export const colors = {
  // Brand
  brand: {
    primary: '#5146e6',
    hover: '#401aca',
  },
  
  // Text colors
  text: {
    primary: '#ffffff',
    inverted: '#111111',
    disabled: '#ffffff66',
  },
  
  // Interactive states
  interactive: {
    hover: '#111111',
    selectedBg: '#5146e666',
  },
  
  // Surface colors
  surface: {
    primary: '#1e1e1ee5',
    subtle: '#ffffff33',
    ghost: '#1111111a',
    overlay: '#11111166',
  },
  
  // Control colors
  control: {
    waveform: '#26e589',
    off: '#ef1313',
  },
  
  // Border colors
  border: {
    primary: '#363636',
  },
} as const;

// Typography tokens
export const typography = {
  // Display styles
  display: {
    heading: {
      fontFamily: 'Lexend Deca',
      fontSize: 20,
      fontWeight: 500,
      lineHeight: 1,
    },
    time: {
      fontFamily: 'Lexend Deca',
      fontSize: 16,
      fontWeight: 500,
      lineHeight: 1,
    },
  },
  
  // UI text styles
  ui: {
    button: {
      fontFamily: 'Lexend Deca',
      fontSize: 16,
      fontWeight: 500,
      lineHeight: 1.25,
    },
    label: {
      fontFamily: 'Lexend Deca',
      fontSize: 16,
      fontWeight: 300,
      lineHeight: 1,
    },
    labelEmphasis: {
      fontFamily: 'Lexend Deca',
      fontSize: 16,
      fontWeight: 500,
      lineHeight: 1,
    },
    description: {
      fontFamily: 'Lexend Deca',
      fontSize: 14,
      fontWeight: 300,
      lineHeight: 1,
    },
    menuOptionHeading: {
      fontFamily: 'Lexend Deca',
      fontSize: 16,
      fontWeight: 500,
      lineHeight: 1,
    },
    optionLabel: {
      fontFamily: 'Lexend Deca',
      fontSize: 16,
      fontWeight: 300,
      lineHeight: 1,
    },
    xsmallIndicator: {
      fontFamily: 'Lexend Deca',
      fontSize: 12,
      fontWeight: 300,
      lineHeight: 1,
    },
  },
} as const;

// Spacing tokens
export const spacing = {
  0: 0,
  1: 2,
  2: 4,
  3: 8,
  4: 12,
  5: 16,
  6: 24,
  7: 32,
} as const;

// Border radius tokens
export const radius = {
  s: 8,
  m: 12,
} as const;

// Border width tokens
export const borders = {
  thin: 1,
  thick: 4,
} as const;

// CSS Custom Properties for Tailwind integration
export const cssVariables = {
  '--color-brand-primary': colors.brand.primary,
  '--color-brand-hover': colors.brand.hover,
  '--color-text-primary': colors.text.primary,
  '--color-text-inverted': colors.text.inverted,
  '--color-text-disabled': colors.text.disabled,
  '--color-interactive-hover': colors.interactive.hover,
  '--color-interactive-selected-bg': colors.interactive.selectedBg,
  '--color-surface-primary': colors.surface.primary,
  '--color-surface-subtle': colors.surface.subtle,
  '--color-surface-ghost': colors.surface.ghost,
  '--color-surface-overlay': colors.surface.overlay,
  '--color-control-waveform': colors.control.waveform,
  '--color-control-off': colors.control.off,
  '--color-border-primary': colors.border.primary,
  '--font-family-primary': typography.ui.label.fontFamily,
} as const;