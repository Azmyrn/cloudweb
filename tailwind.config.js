/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          indigo: "#4F46E5",
          indigoDark: "#4338CA",
          navy: "#0F172A",
          slate: "#1E293B"
        }
      }
    }
  },
  plugins: []
};
