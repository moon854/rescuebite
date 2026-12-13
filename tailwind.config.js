/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#176B45',
          secondary: '#35A86B',
          light: '#E8F5EC',
          accent: '#FFB547',
          cream: '#F8FAF5',
          dark: '#18352A',
          muted: '#758579',
          border: '#E5EBE3',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 28px rgba(24, 53, 42, 0.14)',
        card: '0 10px 25px rgba(24, 53, 42, 0.14), 0 4px 10px rgba(24, 53, 42, 0.08)',
        elevated: '0 24px 48px rgba(23, 107, 69, 0.30), 0 10px 22px rgba(24, 53, 42, 0.16)',
        glow: '0 14px 30px rgba(23, 107, 69, 0.52)',
        'accent-glow': '0 14px 30px rgba(255, 181, 71, 0.65)',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'float-slow': 'floatSlow 5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
