// Builds the browser code in web/src into ../app/static, where the Python app serves it at /static.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  base: "/static/",
  build: {
    outDir: "../app/static",
    emptyOutDir: true,
    manifest: true, // lists the built file names so the Python page can link to them
    rollupOptions: { input: "src/main.tsx" },
  },
});
