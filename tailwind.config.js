/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: {
          DEFAULT: '#07030F',
          900: '#07030F',
          800: '#0C0718',
          700: '#120B24',
          600: '#1A1033',
          500: '#241647',
        },
        violet: {
          glow: '#8B5CF6',
          deep: '#6D28D9',
          royal: '#7C3AED',
        },
        magenta: {
          DEFAULT: '#D946EF',
          soft: '#E879F9',
        },
        gold: '#F5C451',
      },
      fontFamily: {
        sans: ['Inter', 'Sora', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Sora', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(139,92,246,0.25), 0 8px 32px -8px rgba(139,92,246,0.45)',
        'glow-sm': '0 0 0 1px rgba(139,92,246,0.18), 0 4px 18px -4px rgba(139,92,246,0.35)',
        card: '0 1px 0 rgba(255,255,255,0.04) inset, 0 12px 40px -12px rgba(0,0,0,0.7)',
      },
      backgroundImage: {
        'void-radial':
          'radial-gradient(1200px 800px at 20% -10%, rgba(124,58,237,0.22), transparent 60%), radial-gradient(900px 700px at 110% 10%, rgba(217,70,239,0.12), transparent 55%), radial-gradient(1000px 800px at 50% 120%, rgba(109,40,217,0.18), transparent 60%)',
        'brand-gradient': 'linear-gradient(120deg, #7C3AED 0%, #A855F7 45%, #D946EF 100%)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'fade-up': 'fadeUp .5s cubic-bezier(.22,1,.36,1) both',
        shimmer: 'shimmer 1.8s infinite',
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
