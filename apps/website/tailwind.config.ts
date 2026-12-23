import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/sections/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        occd: {
          red: {
            DEFAULT: "#E5192D",
            50: "#FFF1F2",
            100: "#FFE4E6",
            200: "#FECDD3",
            300: "#FDA4AF",
            400: "#FB7185",
            500: "#E5192D",
            600: "#D11326",
            700: "#BE123C",
            800: "#9F1239",
            900: "#881337",
            950: "#4C0519",
          },
          burgundy: "#7F1D1D",
          charcoal: "#0F172A",
          dark: "#0B0F19",
          slate: "#1E293B",
          gray: "#F8FAFC",
        },
        product: {
          coke: {
            red: "#E5192D",
            dark: "#1A0507",
            light: "#FFF1F2",
          },
          sprite: {
            green: "#10B981",
            lime: "#22C55E",
            dark: "#062817",
            light: "#ECFDF5",
          },
          fanta: {
            orange: "#F97316",
            amber: "#F59E0B",
            dark: "#2A1203",
            light: "#FFF7ED",
          },
          ambo: {
            cyan: "#06B6D4",
            blue: "#2563EB",
            dark: "#051C2C",
            light: "#ECFEFF",
          },
        },
        "brand-red": {
          DEFAULT: "#E5192D",
          hover: "#CC1425",
          light: "#FFF1F2",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        primary: {
          DEFAULT: "#E5192D",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#0F172A",
          foreground: "#FFFFFF",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "#E5192D",
          foreground: "#FFFFFF",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "#E5192D",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: [
          "var(--font-display)",
          "var(--font-sans)",
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px) rotate(0deg)" },
          "50%": { transform: "translateY(-12px) rotate(1.5deg)" },
        },
        "float-reverse": {
          "0%, 100%": { transform: "translateY(0px) rotate(0deg)" },
          "50%": { transform: "translateY(12px) rotate(-1.5deg)" },
        },
        pulseGlow: {
          "0%, 100%": { opacity: "0.4", transform: "scale(1)" },
          "50%": { opacity: "0.8", transform: "scale(1.06)" },
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "marquee-reverse": {
          "0%": { transform: "translateX(-50%)" },
          "100%": { transform: "translateX(0%)" },
        },
        routeDash: {
          "0%": { strokeDashoffset: "100" },
          "100%": { strokeDashoffset: "0" },
        },
        bubbleRise: {
          "0%": { transform: "translateY(100%) scale(0.6)", opacity: "0" },
          "50%": { opacity: "0.8" },
          "100%": { transform: "translateY(-120%) scale(1.1)", opacity: "0" },
        },
        wobble: {
          "0%, 100%": { transform: "rotate(0deg)" },
          "25%": { transform: "rotate(-4deg)" },
          "75%": { transform: "rotate(4deg)" },
        },
        "bounce-subtle": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        "float-slow": "float 8s ease-in-out infinite",
        "float-reverse": "float-reverse 7s ease-in-out infinite",
        "pulse-glow": "pulseGlow 4s ease-in-out infinite",
        marquee: "marquee 26s linear infinite",
        "marquee-slow": "marquee 38s linear infinite",
        "marquee-reverse": "marquee-reverse 30s linear infinite",
        "route-dash": "routeDash 3s linear infinite",
        "bubble-1": "bubbleRise 4s ease-in infinite",
        "bubble-2": "bubbleRise 5.5s ease-in 1s infinite",
        "bubble-3": "bubbleRise 3.5s ease-in 2s infinite",
        "bubble-4": "bubbleRise 6s ease-in 0.5s infinite",
        wobble: "wobble 0.6s ease-in-out",
        "bounce-subtle": "bounce-subtle 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
