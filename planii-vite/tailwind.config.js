/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Jetons shadcn (composants de src/components/ui) branchés sur la palette Planii,
           pour suivre automatiquement le thème clair ou sombre. */
        background: 'var(--bg)',
        foreground: 'var(--text)',
        card: { DEFAULT: 'var(--surface)', foreground: 'var(--text)' },
        muted: { DEFAULT: 'var(--surface-2)', foreground: 'var(--muted)' },
        primary: { DEFAULT: 'var(--accent)', foreground: 'var(--on-accent)' },
        secondary: { DEFAULT: 'var(--line)', foreground: 'var(--text)' },
        border: 'var(--line)',
        planii: {
          bg: 'var(--bg)', surface: 'var(--surface)', surface2: 'var(--surface-2)',
          line: 'var(--line)', text: 'var(--text)', muted: 'var(--muted)',
          accent: 'var(--accent)', accentbg: 'var(--accent-bg)',
          ok: 'var(--ok)', danger: 'var(--danger)', warn: 'var(--warn)',
        },
      },
      borderRadius: { xl2: '12px' },
    },
  },
  plugins: [],
}
