// Naming rules shared by the runtime (`fromFolder`) and codegen (the registry's types).

/** The built-in tool the model calls to load a toolset. */
export const LOAD_TOOLS = "loadTools";

/**
 * The name of a tool file's default export: the file name in camelCase (`lookup-order.ts` →
 * `lookupOrder`), or the folder's for an index file (`billing/index.ts` → `billing`).
 */
export function toolNameFromPath(file: string) {
  const parts = file.replace(/\.[^./]+$/, "").split("/");
  let base = parts.pop() ?? "";
  if (base === "index" && parts.length > 0) base = parts.pop() ?? base;
  return base.replace(/[-_.\s]+([a-z0-9])/gi, (_, c: string) => c.toUpperCase());
}
