import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      },
      "/ktc": {
        target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      },
      "/ncp": {
        target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      }
    },
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            const pkg = id.split("node_modules/")[1];
            if (!pkg) return undefined;
            return pkg.startsWith("@")
              ? pkg.split("/").slice(0, 2).join("/")
              : pkg.split("/")[0];
          }
          return undefined;
        },
      },
    },
  },
})
