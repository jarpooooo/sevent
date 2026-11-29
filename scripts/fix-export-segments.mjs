import fs from "node:fs";
import path from "node:path";

/**
 * Workaround for Next.js 16.4.6 static export on Windows:
 * `export/index.js` uses `path.relative()` (backslash separators) before calling
 * `convertSegmentPathToStaticExportFilename()` which only replaces `/` with `.`.
 * As a result, segment prefetch `.txt` files are written into nested `__next.*`
 * directories instead of flat dot-separated filenames requested by the client router.
 */
const OUT_DIR = path.resolve(process.cwd(), "out");

function flattenNextDir(parentDir, dirName) {
  const rootDir = path.join(parentDir, dirName);
  let moved = 0;

  function walk(curDir, relParts) {
    for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
      const full = path.join(curDir, entry.name);
      if (entry.isDirectory()) {
        walk(full, [...relParts, entry.name]);
      } else if (entry.isFile()) {
        const flatName = [dirName, ...relParts, entry.name].join(".");
        const dest = path.join(parentDir, flatName);
        fs.renameSync(full, dest);
        moved += 1;
      }
    }
  }

  walk(rootDir, []);
  fs.rmSync(rootDir, { recursive: true, force: true });
  return moved;
}

function scan(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith("__next.")) {
      total += flattenNextDir(dir, entry.name);
    } else {
      total += scan(path.join(dir, entry.name));
    }
  }
  return total;
}

if (fs.existsSync(OUT_DIR)) {
  const count = scan(OUT_DIR);
  if (count > 0) {
    console.log(`[fix-export-segments] Flattened ${count} static segment files in out/`);
  }
}
