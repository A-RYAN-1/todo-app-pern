/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{js,jsx}", "./public/index.html"],
  theme: {
    extend: {
      fontFamily: { sans: ["ui-sans-serif", "system-ui", "sans-serif"] },
      colors: {
        bg: token("bg"),
        surface: token("surface"),
        sunken: token("sunken"),
        line: token("line"),
        ink: token("ink"),
        muted: token("muted"),
        accent: token("accent"),
        "accent-ink": token("accent-ink"),
        danger: token("danger"),
        warn: token("warn"),
        ok: token("ok"),
        info: token("info"),
      },
    },
  },
  plugins: [],
};
