/**
 * Writes WebP variants (480/960/1600 px wide) of the bundled demo photos to public/demo/_v/.
 * Originals are never modified. Re-run after adding demo photos:
 *   npx tsx scripts/generate-demo-image-variants.ts
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_VARIANT_WIDTHS, demoVariantPath } from "../src/lib/media/image-variants";

const PUBLIC = path.join(process.cwd(), "public");
const DEMO = path.join(PUBLIC, "demo");

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "_v") out.push(...(await walk(full)));
    } else if (/\.(jpe?g|png)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  let before = 0;
  let after = 0;
  for (const file of await walk(DEMO)) {
    const url = "/" + path.relative(PUBLIC, file).split(path.sep).join("/");
    const input = await fs.readFile(file);
    before += input.byteLength;
    const meta = await sharp(input).metadata();
    for (const w of IMAGE_VARIANT_WIDTHS) {
      const target = path.join(PUBLIC, demoVariantPath(url, w).slice(1));
      await fs.mkdir(path.dirname(target), { recursive: true });
      const buf = await sharp(input)
        .rotate()
        .resize({ width: Math.min(w, meta.width ?? w), withoutEnlargement: true })
        .webp({ quality: w >= 1600 ? 76 : 78 })
        .toBuffer();
      await fs.writeFile(target, buf);
      if (w === 960) after += buf.byteLength;
    }
  }
  console.log(
    `Demo photos: originals ${(before / 1024).toFixed(0)} KB, 960w WebP ${(after / 1024).toFixed(0)} KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
