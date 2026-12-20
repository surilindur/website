import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  base: process.env.BASE_URL,
  define: {
    global: {},
  },
  optimizeDeps: {
    include: ["fetch-sparql-endpoint"],
  },
  plugins: [
    react(),
    tailwindcss(),
    nodePolyfills({ globals: { global: true }, include: ["events"] }),
  ],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
});
