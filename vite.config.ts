import { defineConfig } from "vite";
export default defineConfig({
  server: {
    watch: {
      ignored: [
        "**/.toolchain/**",
        "**/android/**",
        "**/artifacts/**",
        "**/test-results/**",
        "**/playwright-report/**",
      ],
    },
  },
});
