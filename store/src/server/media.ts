import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { uid } from "@/lib/id";
import { db, files } from "./db";
import { HttpError } from "./http";
import { Media, Product } from "./models";

/** Where pictures were kept before they moved into the database. */
const OLD_UPLOADS = path.join(process.cwd(), ".data", "uploads");
export const usesBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

const BUILT_IN = ["logo-hero", "emblem", "cloud-violet", "cloud-blue", "banner", "sky", "craft-front", "craft-back", "run-front", "run-back", "owaveor-front", "modern-back", "xmas-back", "gym-front", "gym-back", "cat-shirts", "cat-shorts", "cat-hoodies", "cat-pants"];

export async function listMedia() {
  await db();
  const [uploads, products] = await Promise.all([
    Media.findLight({}, { sort: [["createdAt", "DESC"]], limit: 300 }),
    Product.find(),
  ]);
  const urls = [...uploads.map((m) => m.url), ...products.flatMap((p) => p.images.map((i) => i.url)), ...BUILT_IN.map((n) => `/seed/${n}.webp`)];
  return { urls: [...new Set(urls)], blob: usesBlob() };
}

/** Every upload is re-saved as a fresh picture, so a file that only pretends to be an image is refused. */
export async function saveUpload(file: File) {
  if (file.size > 10 * 1024 * 1024) throw new HttpError(413, "That picture is over 10 MB. Choose a smaller one.");
  let output: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { animated: false, limitInputPixels: 50_000_000 });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp", "gif", "avif"].includes(meta.format ?? "")) throw new Error("type");
    const sized = image.rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
    output = await sized.clone().webp({ quality: 86 }).toBuffer();
    // Keeps very detailed pictures small enough for the database to accept.
    if (output.length > 3_000_000) output = await sized.clone().resize({ width: 1800, height: 1800, fit: "inside" }).webp({ quality: 74 }).toBuffer();
  } catch {
    throw new HttpError(415, "Use a JPG, PNG or WebP picture.");
  }
  const name = `${uid()}${uid()}.webp`;
  await files.save(name, output);
  await Media.create({ url: `/media/${name}`, name: file.name.slice(0, 120) });
  return `/media/${name}`;
}

/** A stored picture. One still in the old folder is moved into the database the first time it is asked for. */
export async function readUpload(name: string) {
  const saved = await files.read(name);
  if (saved) return saved;
  const old = await readFile(path.join(/*turbopackIgnore: true*/ OLD_UPLOADS, name)).catch(() => null);
  if (old) await files.save(name, old);
  return old;
}
