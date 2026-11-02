import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// SPA admin — build ra `dist/web`, được Worker phục vụ qua binding ASSETS (wrangler.jsonc).
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: { outDir: "dist/web", emptyOutDir: true },
  server: {
    // `npm run dev`: vite cho SPA, API chuyển sang `wrangler dev` (cổng 8787).
    proxy: { "/api": "http://localhost:8787", "/fonts": "http://localhost:8787" },
  },
});
