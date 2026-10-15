import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Generated registries import "useloom"; test them against source, not dist.
    alias: { useloom: fileURLToPath(new URL("./src/index.ts", import.meta.url)) },
  },
});
