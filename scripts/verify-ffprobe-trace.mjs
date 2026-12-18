import assert from "node:assert/strict";
import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { verifyBinary } from "./prepare-ffprobe.mjs";

if (process.platform !== "linux" || process.arch !== "x64") {
  if (process.env.VERCEL) throw new Error("Unsupported Vercel ffprobe architecture");
  console.log("ffprobe trace check skipped on non-Linux-x64 local build");
} else {
  const trace = resolve(".next/server/app/api/audio/route.js.nft.json");
  const paths = new Set(JSON.parse(readFileSync(trace, "utf8")).files.map(p => resolve(dirname(trace), p)));
  for (const name of ["ffprobe", "VERSION.txt", "LICENSE.txt", "NOTICE.md", "manifest.json"]) {
    const path = resolve("vendor/ffprobe/linux-x64", name);
    assert(paths.has(path), "Missing ffprobe trace asset: " + name);
  }
  const binary = resolve("vendor/ffprobe/linux-x64/ffprobe");
  verifyBinary(readFileSync(binary));
  accessSync(binary, constants.X_OK);
  // Conservative standard-path budget; never silently opt into a large-function beta.
  const realFiles = new Set([...paths].map(p => realpathSync(p)));
  const bytes = [...realFiles].reduce((sum, p) => sum + statSync(p).size, 0);
  assert(bytes < 240000000, "Audio route trace exceeds 240 MB safety budget");
  console.log(JSON.stringify({ audioRouteTraceBytes: bytes, binaryBytes: statSync(binary).size, budgetBytes: 240000000 }));
}
