import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Dark theme
        bg: {
          primary: '#000000',
          secondary: '#0A0A0A',
          tertiary: '#111111',
          elevated: '#1A1A1A',
        },
        text: {
          primary: '#FFFFFF',
          secondary: '#A1A1AA',
          tertiary: '#71717A',
          muted: '#52525B',
        },
        accent: {
          purple: '#A78BFA',
          'purple-bright': '#C4B5FD',
          cyan: '#22D3EE',
          green: '#34D399',
          yellow: '#FBBF24',
          red: '#F87171',
        },
        border: {
          subtle: 'rgba(255, 255, 255, 0.06)',
          default: 'rgba(255, 255, 255, 0.1)',
          strong: 'rgba(255, 255, 255, 0.15)',
          accent: 'rgba(167, 139, 250, 0.3)',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      fontSize: {
        'display': 'clamp(40px, 6vw, 72px)',
        'h1': 'clamp(32px, 4.5vw, 56px)',
        'h2': 'clamp(28px, 3.5vw, 48px)',
        'h3': 'clamp(20px, 2.5vw, 32px)',
        'body-lg': 'clamp(16px, 1.8vw, 20px)',
      },
      boxShadow: {
        'md-dark': '0 4px 16px rgba(0, 0, 0, 0.5)',
        'lg-dark': '0 8px 32px rgba(0, 0, 0, 0.6)',
        'glow-purple': '0 0 20px rgba(167, 139, 250, 0.4)',
        'glow-cyan': '0 0 20px rgba(34, 211, 238, 0.4)',
      },
      backdropBlur: {
        'glass': '20px',
      },
      animation: {
        'shimmer': 'shimmer 1.5s infinite',
        'agent-pulse': 'agentPulse 3s ease-in-out infinite',
        'progress-glow': 'progressGlow 2s ease-in-out infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        agentPulse: {
          '0%, 100%': {
            transform: 'scale(1)',
            boxShadow: '0 0 20px rgba(167, 139, 250, 0.4), 0 0 40px rgba(167, 139, 250, 0.2)',
          },
          '50%': {
            transform: 'scale(1.05)',
            boxShadow: '0 0 30px rgba(167, 139, 250, 0.6), 0 0 60px rgba(167, 139, 250, 0.3)',
          },
        },
        progressGlow: {
          '0%, 100%': { boxShadow: '0 0 12px rgba(167, 139, 250, 0.6)' },
          '50%': { boxShadow: '0 0 20px rgba(167, 139, 250, 0.8)' },
        },
      },
    },
  },
  plugins: [],
}
export default config
