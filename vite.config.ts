/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// The web app lives in web/ and builds to dist/, which the Worker serves.
// In development, /api goes to `wrangler dev` on its default port. Tests
// run from the repository root, not from the web app's root.
export default defineConfig({
  root: "web",
  plugins: [react()],
  build: { outDir: "../dist", emptyOutDir: true },
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
  test: { root: fileURLToPath(new URL(".", import.meta.url)) },
});
