/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        decor: ['"Cinzel Decorative"', 'Cinzel', 'Georgia', 'serif'],
        serif: ['"Crimson Pro"', 'Georgia', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        slate: {
          matte: "#14161b",
          dark: "#1f242e",
          border: "#333a46",
        },
        iron: {
          weathered: "#4b525d",
        },
        brass: {
          tarnished: "#9a7d3a",
        },
        gold: {
          blood: "#8a2b1e",
        },
      },
    },
  },
  plugins: [],
}
