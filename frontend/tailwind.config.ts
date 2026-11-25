import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        luxury: {
          ivory: "rgb(var(--palette-cream-rgb) / <alpha-value>)",
          sidebar: "rgb(var(--palette-sidebar-rgb) / <alpha-value>)",
          card: "rgb(var(--palette-surface-rgb) / <alpha-value>)",
          tint: "rgb(var(--palette-tint-rgb) / <alpha-value>)",
          parchment: "rgb(var(--palette-parchment-rgb) / <alpha-value>)",
          espresso: "rgb(var(--palette-ink-rgb) / <alpha-value>)",
          cocoa: "rgb(var(--palette-muted-rgb) / <alpha-value>)",
          burgundy: "rgb(var(--palette-active-rgb) / <alpha-value>)",
          "burgundy-soft": "rgb(var(--palette-active-soft-rgb) / <alpha-value>)",
          "btn-bg": "rgb(var(--btn-primary-bg-rgb) / <alpha-value>)",
          "btn-text": "rgb(var(--btn-primary-text-rgb) / <alpha-value>)",
          "btn-hover": "rgb(var(--btn-primary-hover-rgb) / <alpha-value>)",
        },
        atelier: {
          cream: "rgb(var(--atelier-cream-rgb) / <alpha-value>)",
          silk: "rgb(var(--atelier-silk-rgb) / <alpha-value>)",
          oat: "rgb(var(--atelier-oat-rgb) / <alpha-value>)",
          white: "rgb(var(--atelier-white-rgb) / <alpha-value>)",
          espresso: "rgb(var(--atelier-espresso-rgb) / <alpha-value>)",
          umber: "rgb(var(--atelier-umber-rgb) / <alpha-value>)",
          cocoa: "rgb(var(--atelier-cocoa-rgb) / <alpha-value>)",
          border: "var(--atelier-border)",
          "border-subtle": "var(--atelier-border-subtle)",
        },
        action: {
          bordeaux: "rgb(var(--action-bordeaux-rgb) / <alpha-value>)",
          venetian: "rgb(var(--action-venetian-rgb) / <alpha-value>)",
          terracotta: "rgb(var(--action-terracotta-rgb) / <alpha-value>)",
          cognac: "rgb(var(--action-cognac-rgb) / <alpha-value>)",
          camel: "rgb(var(--action-camel-rgb) / <alpha-value>)",
        },
        metric: {
          accent: "rgb(var(--metric-accent-rgb) / <alpha-value>)",
        },
        ai: {
          accent: "rgb(var(--ai-accent-rgb) / <alpha-value>)",
          "accent-subtle": "rgb(var(--ai-accent-subtle-rgb) / <alpha-value>)",
          "accent-text": "rgb(var(--ai-accent-text-rgb) / <alpha-value>)",
          "accent-border": "var(--ai-accent-border)",
        },
      },
      fontFamily: {
        editorial: ["var(--font-cormorant)", "Georgia", "serif"],
        sans: ["var(--font-jakarta)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        hairline: "0 1px 3px 0 rgba(59, 48, 48, 0.08)",
        atelier: "0 16px 40px -12px rgba(59, 48, 48, 0.16)",
        "atelier-elevated": "0 24px 56px -14px rgba(102, 67, 67, 0.20)",
        "luxury-glow": "0 20px 50px -12px rgba(121, 87, 87, 0.24)",
      },
    },
  },
  plugins: [],
};

export default config;
