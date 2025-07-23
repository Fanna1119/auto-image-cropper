import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { builtinModules } from "module";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ["lucide-react"],
  },
  build: {
    commonjsOptions: {
      ignore: [...builtinModules, "ws"],
    },
  },
});
