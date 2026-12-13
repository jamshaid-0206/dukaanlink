import type { Config } from 'tailwindcss';

/**
 * DukaanLink design system — "classical editorial commerce".
 *
 * Core palette (single source of truth, mirrored in src/styles/tokens.css):
 *   white      #FFFFFF   paper
 *   off-white  #F6F6F4   canvas / image wells
 *   charcoal   #242424   ink, primary actions
 *   grey       #777777   secondary text
 *   violet     #5B29FC   logo purple: accent + primary actions (token name: brass)
 *   border     #E5E5E2   hairlines
 *
 * Legacy palette names (forest / warm / sage / amber) are kept as aliases so every
 * existing screen inherits the new identity; new code should use ink / paper / brass / line.
 */
const ink = {
  DEFAULT: '#242424',
  50: '#F6F6F4',
  100: '#EFEFEC',
  200: '#E5E5E2',
  300: '#A8A8A4',
  400: '#777777',
  500: '#5C5C5A',
  600: '#454544',
  700: '#333333',
  800: '#242424',
  900: '#161616',
};

// "brass" is the accent token name used across the app; it now carries the reference
// violet so every accent, primary button and highlight follows the Carton look.
const brass = {
  DEFAULT: '#5B29FC',
  50: '#F3EFFF',
  100: '#E7DFFF',
  200: '#CFBFFE',
  300: '#AE95FD',
  400: '#8562FC',
  500: '#5B29FC',
  600: '#4A1BE3',
  700: '#3B15B8',
  800: '#2D118B',
  900: '#1F0C5F',
};
const paper = {
  DEFAULT: '#FFFFFF',
  50: '#F6F6F4',
  100: '#F1F1EE',
  200: '#E5E5E2',
  300: '#E5E5E2',
  400: '#D2D2CE',
};

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink,
        brass,
        paper,
        line: '#E5E5E2',
        canvas: '#F6F6F4',
        // Legacy aliases — primary actions are charcoal, never violet.
        forest: {
          DEFAULT: '#242424',
          50: '#F6F6F4',
          100: '#EFEFEC',
          200: '#E5E5E2',
          300: '#C9C9C5',
          400: '#8A8A87',
          500: '#242424',
          600: '#161616',
          700: '#161616',
          800: '#121212',
          900: '#0D0D0D',
        },
        warm: paper,
        sage: { DEFAULT: '#F6F6F4', 50: '#F6F6F4', 100: '#F1F1EE', 200: '#E5E5E2', 300: '#D2D2CE' },
        amber: brass,
        charcoal: ink,
        success: { DEFAULT: '#2F6B4F', bg: '#EEF4F0', line: '#CFE0D5' },
        warning: { DEFAULT: '#8A5A12', bg: '#FAF4E8', line: '#EBD9B4' },
        danger: { DEFAULT: '#A23B32', bg: '#FAF0EE', line: '#EDCFCB' },
        info: { DEFAULT: '#3A5670', bg: '#F0F3F6', line: '#D3DDE6' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        eyebrow: ['11px', { lineHeight: '16px', letterSpacing: '0.08em' }],
        meta: ['12px', { lineHeight: '18px' }],
      },
      borderRadius: {
        none: '0',
        sm: '4px',
        DEFAULT: '6px',
        md: '10px',
        lg: '14px',
        xl: '18px',
        '2xl': '22px',
        '3xl': '28px',
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(36, 36, 36, 0.04)',
        card: '0 10px 30px -12px rgba(36, 36, 36, 0.14)',
        lift: '0 18px 40px -20px rgba(36, 36, 36, 0.22)',
        pill: '0 1px 2px rgba(36, 36, 36, 0.06)',
        accent: '0 10px 24px -10px rgba(91, 41, 252, 0.5)',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
      transitionDuration: {
        250: '250ms',
        350: '350ms',
        450: '450ms',
        700: '700ms',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translate3d(0, 14px, 0)' },
          to: { opacity: '1', transform: 'translate3d(0, 0, 0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-in-end': {
          from: { transform: 'translate3d(100%, 0, 0)' },
          to: { transform: 'translate3d(0, 0, 0)' },
        },
        'slide-in-start': {
          from: { transform: 'translate3d(-100%, 0, 0)' },
          to: { transform: 'translate3d(0, 0, 0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'translate3d(0, 8px, 0) scale(0.985)' },
          to: { opacity: '1', transform: 'translate3d(0, 0, 0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 600ms cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'fade-in': 'fade-in 400ms ease-out both',
        'slide-in-end': 'slide-in-end 350ms cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'slide-in-start': 'slide-in-start 350ms cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'scale-in': 'scale-in 300ms cubic-bezier(0.22, 0.61, 0.36, 1) both',
        shimmer: 'shimmer 1.4s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
