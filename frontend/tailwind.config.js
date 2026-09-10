export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        heading: ['Sora', 'sans-serif'],
        body: ['Plus Jakarta Sans', 'sans-serif'],
      },
      colors: {
        primary: {
          50: 'var(--color-primary-bg)',
          //100: 'var(--color-primary-light)',
          200: 'color-mix(in srgb, var(--color-primary-light) 84%, white 16%)',
          300: 'color-mix(in srgb, var(--color-primary-light) 68%, var(--color-primary) 32%)',
          400: 'color-mix(in srgb, var(--color-primary) 78%, white 22%)',
          500: 'var(--color-primary)',
          600: 'var(--color-primary-hover)',
          700: 'var(--color-primary-active)',
          800: 'color-mix(in srgb, var(--color-primary-active) 82%, black 18%)',
          900: 'color-mix(in srgb, var(--color-primary-active) 68%, black 32%)',
        },
      },
      boxShadow: {
        soft: '0 4px 12px rgba(42, 52, 52, 0.03)',
        medium: '0 8px 24px rgba(42, 52, 52, 0.06)',
      },
      maxWidth: {
        '7xl': 'none',
      },
      borderRadius: {
        DEFAULT: '8px',
        sm: '8px',
        md: '8px',
        lg: '8px',
        xl: '8px',
        '2xl': '8px',
        '3xl': '8px',
        full: '8px',
      },
    },
  },
  plugins: [],
}
