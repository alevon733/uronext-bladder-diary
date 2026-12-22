// Writes out/sw.js after `next build`, with a list of every exported file to store for offline use.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, "out");
const template = await readFile(path.join(root, "scripts/sw.template.js"), "utf8");

const files = (await readdir(out, { recursive: true, withFileTypes: true }))
  // Only Chrome's install dialog and link previews use these pictures, so patients don't store them.
  .filter((f) => f.isFile() && !f.parentPath.endsWith("screenshots") && !["sw.js", "og.png"].includes(f.name) && !f.name.endsWith(".map"))
  .map((f) => path.relative(out, path.join(f.parentPath, f.name)).split(path.sep).join("/"))
  .sort();

const hash = createHash("sha256").update(template);
let bytes = 0;
for (const file of files) {
  const content = await readFile(path.join(out, file));
  bytes += content.length;
  hash.update(file).update(content);
}
const version = hash.digest("hex").slice(0, 12);

await writeFile(
  path.join(out, "sw.js"),
  template
    .replace("__VERSION__", version)
    .replace("__FILES__", JSON.stringify(files.map((f) => `/${f}`), null, 1)),
);
console.log(`Service worker ${version}: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
