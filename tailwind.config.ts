import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#07090d",
        panel: "#10151c",
        panel2: "#171e29",
        line: "#2a3548",
        muted: "#8b97ab",
        gold: "#e8b84a",
        up: "#2fce9a",
        down: "#ff5d73",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 10px 40px rgba(0,0,0,0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
