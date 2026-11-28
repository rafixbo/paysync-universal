/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./lib/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { pink: "#E2136E", orange: "#F6921E", purple: "#8C3494", navy: "#1E3A5F", teal: "#0F766E" },
      },
    },
  },
  plugins: [],
};
