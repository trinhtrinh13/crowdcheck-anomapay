import { defineConfig } from "vite";
// Relative base so the build works on GitHub Pages under any repository name.
export default defineConfig({ base: "./", optimizeDeps: { exclude: ["@anomaorg/arm-bindings"] } });
