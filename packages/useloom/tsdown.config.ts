import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    react: "src/react.ts",
    ui: "src/ui/index.ts",
    next: "src/next.ts",
    "next-plugin": "src/next-plugin.ts",
    tanstack: "src/tanstack.ts",
    vite: "src/vite.ts",
    supabase: "src/supabase.ts",
    sqlite: "src/sqlite.ts",
    cli: "src/cli.ts",
  },
  format: "esm",
  dts: true,
});
