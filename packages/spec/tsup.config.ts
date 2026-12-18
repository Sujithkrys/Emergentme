import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: { index: "src/index.ts" },
    format: ["esm"],
    target: "node22",
    platform: "neutral",
    dts: true,
    sourcemap: true,
    clean: true,
    outDir: "dist",
    external: ["zod"],
  },
  {
    // Standalone CLI: zod bundled in, so `node dist/cli.mjs` runs without node_modules.
    entry: { cli: "src/cli.ts" },
    format: ["esm"],
    target: "node22",
    platform: "node",
    dts: false,
    clean: false,
    outDir: "dist",
    noExternal: [/.*/],
    banner: { js: "#!/usr/bin/env node" },
    outExtension: () => ({ js: ".mjs" }),
  },
]);
