import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

// Relative base keeps asset paths working on GitHub Pages project sites
// (https://<user>.github.io/witch-spell-atelier/) without hard-coding the repo name.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    minify: "esbuild",
    rollupOptions: {
      input: {
        index: resolve(root, "index.html"),
        strokeTemplateMaker: resolve(root, "tools/strokeTemplateMaker.html"),
        strokeTemplateViewer: resolve(root, "tools/strokeTemplateViewer.html"),
        sigilSignDetectorLab: resolve(root, "tools/sigilSignDetectorLab.html"),
        spellEffectLab: resolve(root, "tools/spellEffectLab.html")
      }
    }
  }
});
