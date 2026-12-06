// main.ts — news-image-20261206 entry program (Node 22, built-ins only).
// Writes the fixed front-page render to /output/entry.png, after validating
// it is a well-formed PNG within the competition limits. The render itself
// ("TWO ENDINGS", Sunday 6 December 2026) is bundled in this repo as
// entry.png; this program copies it byte-for-byte so the two grader runs
// are byte-identical.
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1024 * 1024; // 1 MiB
const MAX_DIM = 1024;

// PNG signature: 89 50 4E 47 0D 0A 1A 0A
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function fail(msg: string): never {
  console.error(`main.ts: ${msg}`);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "entry.png");
if (!existsSync(src)) fail(`entry.png not found next to main.ts (${src})`);
const buf = readFileSync(src);

// 1. PNG signature.
if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIG)) {
  fail("entry.png is not a PNG (bad signature)");
}
// 2. Size limit.
if (buf.length > MAX_BYTES) {
  fail(`entry.png is ${buf.length} bytes, over the 1 MiB limit`);
}
// 3. IHDR chunk: length (4) + "IHDR" (4) + width (4 BE) + height (4 BE).
if (buf.length < 33 || buf.toString("ascii", 12, 16) !== "IHDR") {
  fail("entry.png has no IHDR chunk where expected");
}
const width = buf.readUInt32BE(16);
const height = buf.readUInt32BE(20);
if (width > MAX_DIM || height > MAX_DIM) {
  fail(`entry.png is ${width}x${height}, over the 1024x1024 limit`);
}
if (width === 0 || height === 0) fail("entry.png has a zero dimension");
// 4. IEND chunk: a complete PNG ends with a 12-byte IEND chunk
// (length 0 + "IEND" + CRC). This catches a truncated file that would
// otherwise pass the signature/size/IHDR checks above.
if (buf.length < 12 || buf.toString("ascii", buf.length - 8, buf.length - 4) !== "IEND") {
  fail("entry.png has no trailing IEND chunk (truncated?)");
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const out = join(outDir, "entry.png");
writeFileSync(out, buf);
// Re-read the output and confirm it is byte-identical to the source.
const back = readFileSync(out);
if (!back.equals(buf)) fail("output differs from source after write");
console.log(`wrote ${out} (${width}x${height}, ${buf.length} bytes)`);
