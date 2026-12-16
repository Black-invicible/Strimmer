import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const targets = [join(root, "assets", "js"), join(root, "src"), join(root, "sw.js")];
const files = [];

async function collect(path) {
  const entries = await readdir(path, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) await collect(full);
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(full);
  }
}

for (const target of targets) {
  try {
    const stat = await import("node:fs/promises").then(fs => fs.stat(target));
    if (stat.isDirectory()) await collect(target);
    else if (stat.isFile() && target.endsWith(".js")) files.push(target);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

let failed = false;
for (const file of [...new Set(files)].sort()) {
  const source = await readFile(file, "utf8");
  const check = spawnSync(process.execPath, ["--check", "--input-type=module"], {
    input: source,
    encoding: "utf8"
  });
  if (check.status !== 0) {
    failed = true;
    process.stderr.write("\n[SYNTAX ERROR] " + relative(root, file) + "\n");
    process.stderr.write(check.stderr || check.stdout || "Node syntax check failed.\n");
  }
}
if (failed) process.exit(1);
console.log("JavaScript syntax check passed for " + files.length + " files.");
