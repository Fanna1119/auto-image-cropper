import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// import { builtinModules } from "module";
import tailwindcss from "@tailwindcss/vite";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ["lucide-react"],
  },
  // build: {
  //   commonjsOptions: {
  //     ignore: [...builtinModules, "ws"],
  //   },
  // },
});
