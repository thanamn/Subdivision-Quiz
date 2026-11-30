import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? "/Subdivision-Quiz/" : "/",
  plugins: [react()],
  server: {
    watch: {
      ignored: ["**/data/raw/**"],
    },
  },
  test: {
    setupFiles: "./tests/setup/vitest.setup.ts",
    // data tests parse the full world topology and hundreds of country files
    testTimeout: 30_000,
  },
});
