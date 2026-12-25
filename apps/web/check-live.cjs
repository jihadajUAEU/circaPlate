// Run after next build. Include shared layout scripts and deduplicate chunks.
const { pages } = require("./.next/app-build-manifest.json");
const { gzipSync } = require("node:zlib");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const files = new Set([...pages["/layout"], ...pages["/live/page"]]);
let bytes = 0;
for (const file of files) {
  if (!file.endsWith(".js")) continue;
  const js = readFileSync(".next/" + file);
  bytes += gzipSync(js).length;
  for (const marker of ["Kitchen & pickup window", "Reconciled collections", "Reset demo"])
    assert(!js.includes(marker), file + " includes " + marker);
}
console.log("Live Rescue initial JS (gzip bytes)", bytes);
assert(bytes > 0 && bytes < 175 * 1024, "Live Rescue exceeded the initial script budget");
