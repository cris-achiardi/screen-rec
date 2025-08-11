/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,js,ts,jsx,tsx}",
  ],
  theme: {
    fontFamily: {
      sans: ['Lexend Deca', 'system-ui', 'sans-serif'],
    },
    extend: {
      colors: {
        brand: {
          primary: '#5146e6',
          hover: '#401aca',
        },
        text: {
          primary: '#ffffff',
          inverted: '#111111',
          disabled: '#ffffff66',
        },
        interactive: {
          hover: '#111111',
          'selected-bg': '#5146e666',
        },
        surface: {
          primary: '#1e1e1ee5',
          subtle: '#ffffff33',
          ghost: '#1111111a',
          overlay: '#11111166',
        },
        control: {
          waveform: '#26e589',
          off: '#ef1313',
        },
        border: {
          primary: '#363636',
        },
      },
      spacing: {
        '0': '0px',
        '1': '2px',
        '2': '4px',
        '3': '8px',
        '4': '12px',
        '5': '16px',
        '6': '24px',
        '7': '32px',
      },
      borderRadius: {
        's': '8px',
        'm': '12px',
      },
      borderWidth: {
        'thin': '1px',
        'thick': '4px',
      },
      fontSize: {
        'display-heading': ['20px', { lineHeight: '1' }],
        'display-time': ['16px', { lineHeight: '1' }],
        'ui-button': ['16px', { lineHeight: '1.25' }],
        'ui-label': ['16px', { lineHeight: '1' }],
        'ui-label-emphasis': ['16px', { lineHeight: '1' }],
        'ui-description': ['14px', { lineHeight: '1' }],
        'xsmall-indicator': ['12px', { lineHeight: '1' }],
      },
      fontWeight: {
        'light': '300',
        'medium': '500',
      },
    },
  },
  plugins: [],
}