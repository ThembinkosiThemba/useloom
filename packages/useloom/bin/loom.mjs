#!/usr/bin/env node
// Stable entry for the `loom` command. It exists before the package is built, so
// workspace installs can link the command; the CLI itself lives in dist/.
await import("../dist/cli.mjs");
