// main.ts — news-image-20261203 entrypoint.
// Reads the bundled stories.json, runs the date check, validates the
// bundled 1024x1024 PNG, and copies it byte-for-byte to the output dir.
// Stdlib only, no network. Deterministic: same bytes out on every run.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR || join(HERE, "output");
const DAY = "2026-12-03";
const STATUSES = new Set(["CONFIRMED", "REPORTED", "SCHEDULED", "EXPECTED"]);

function fail(msg: string): never {
  console.error("main.ts: " + msg);
  process.exit(1);
}

// 1. Date check on the story file.
const storiesPath = join(HERE, "stories.json");
if (!existsSync(storiesPath)) fail("stories.json missing next to main.ts");
const data = JSON.parse(readFileSync(storiesPath, "utf8"));
if (data.date !== DAY) fail("stories date " + data.date + " is not " + DAY);
if (!Array.isArray(data.stories) || data.stories.length < 40 || data.stories.length > 50) {
  fail("story count " + (data.stories ? data.stories.length : 0) + " outside 40-50");
}
for (const s of data.stories) {
  if (!STATUSES.has(s.status)) fail("bad status " + s.status);
  if (!/^\d\d:\d\d$/.test(s.time) && s.time !== "-") fail("bad time " + s.time);
  if (!s.title || !s.source || !s.region) fail("story missing title/source/region");
}
const regions = new Set(data.stories.map((s: any) => s.region));
if (regions.size < 10) fail("only " + regions.size + " regions");

// 2. Validate the bundled PNG.
const pngPath = join(HERE, "entry.png");
if (!existsSync(pngPath)) fail("entry.png missing next to main.ts");
const png = readFileSync(pngPath);
if (png.length > 1024 * 1024) fail("entry.png " + png.length + " bytes over 1 MiB");
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!png.subarray(0, 8).equals(SIG)) fail("entry.png is not a PNG");
const w = png.readUInt32BE(16);
const h = png.readUInt32BE(20);
if (w !== 1024 || h !== 1024) fail("entry.png is " + w + "x" + h + ", need 1024x1024");
const IEND = Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
if (!png.subarray(png.length - 8).equals(IEND)) fail("entry.png missing IEND trailer");

// 3. Copy byte-for-byte to the output dir.
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "entry.png"), png);
console.log("main.ts: " + data.stories.length + " stories, " + regions.size + " regions, " + DAY + " OK; entry.png " + png.length + " bytes -> " + OUT);
