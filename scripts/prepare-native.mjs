import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
const root = process.cwd();
const out = path.join(root, "dist");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of ["index.html","story.html","creator.html","manifest.webmanifest","sw.js","robots.txt","sitemap.xml","assets"]) {
  const source = path.join(root, name);
  if (existsSync(source)) await cp(source, path.join(out, name), { recursive: true });
}
console.log("Prepared Strimmer web assets for Android and Windows packaging.");
