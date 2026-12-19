/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./renderer/pages/**/*.html",
    "./renderer/js/**/*.js"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Segoe UI"', "system-ui", "-apple-system", "sans-serif"]
      },
      colors: {
        brand: {
          50: "#EEF2F8",
          100: "#DCE4F0",
          200: "#B8C9E2",
          500: "#3E62A0",
          600: "#243A64",
          700: "#1B2A4A",
          800: "#15213B",
          900: "#0F182B"
        },
        accent: {
          50: "#FDF4EC",
          100: "#FAE4D0",
          500: "#D97B34",
          600: "#C46A27",
          700: "#A3551D"
        },
        canvas: "#F6F7F9",
        ink: {
          DEFAULT: "#182230",
          muted: "#5A6577",
          subtle: "#8A94A6"
        }
      }
    }
  },
  plugins: []
};
