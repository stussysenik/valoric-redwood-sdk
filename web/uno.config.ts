import { defineConfig } from "@unocss/vite";
import presetUno from "@unocss/preset-uno";

export default defineConfig({
  presets: [presetUno()],
  theme: {
    colors: {
      black: "var(--black)",
      "near-black": "var(--near-black)",
      "dark-gray": "var(--dark-gray)",
      "mid-gray": "var(--mid-gray)",
      gray: "var(--gray)",
      silver: "var(--silver)",
      "light-silver": "var(--light-silver)",
      "moon-gray": "var(--moon-gray)",
      "light-gray": "var(--light-gray)",
      "near-white": "var(--near-white)",
      white: "var(--white)",
      blue: "var(--blue)",
      "blue-dim": "var(--blue-dim)",
      "blue-bg": "var(--blue-bg)",
      "blue-bg-hover": "var(--blue-bg-hover)",
      red: "var(--red)",
      "red-bg": "var(--red-bg)",
      green: "var(--green)",
      "green-bg": "var(--green-bg)",
      amber: "var(--amber)",
      "amber-bg": "var(--amber-bg)",
    },
    fontFamily: {
      sans: "var(--sans)",
      mono: "var(--mono)",
    },
  },
  shortcuts: {
    // Add any shortcuts here
  },
});
