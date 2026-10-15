// Copies templates/ into dist/ after tsdown, leaving out local install and build output.
import { cp, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const from = path.join(root, "templates");
const to = path.join(root, "dist/templates");
const skip = new Set(["node_modules", ".next", ".loom", ".env.local", "next-env.d.ts"]);

await rm(to, { recursive: true, force: true });
await cp(from, to, {
  recursive: true,
  filter: (source) => {
    const name = path.basename(source);
    return !skip.has(name) && !name.endsWith(".tsbuildinfo");
  },
});
console.log("copied templates to dist/templates");
