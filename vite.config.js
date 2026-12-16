import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Keep the API's private records outside the development file server.
  server: { fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/server/data/**"] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // CommonJS helpers are shared with React. Keep them out of lazy ML chunks.
          if (id.includes("commonjsHelpers")) return "interop";
          const tf = id.match(/\/node_modules\/@tensorflow\/(tfjs-[^/]+)\//);
          // These WebGL utilities import kernels and must ship alongside them.
          if (tf?.[1] === "tfjs-backend-webgl" && /\/dist\/(kernels|kernel_utils\/(arg_min_max|kernel_funcs_utils)|register_all|index|base)/.test(id)) return "tfjs-webgl-kernels";
          if (tf) return tf[1];
        },
      },
    },
  },
});
