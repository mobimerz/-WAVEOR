/** Prepares web-sized copies of the client's artwork. Only crops and resizes; nothing is redrawn. */
import sharp from "sharp";
import path from "node:path";

const from = path.join(__dirname, "..", "..", "client-assets", "from-site");
const to = path.join(__dirname, "..", "public", "seed");

type Box = [number, number, number, number];
const jobs: [string, string, Box?][] = [
  ["shirts-2.png", "craft-front"],
  ["craft-0.png", "craft-back", [908, 0, 866, 887]],
  ["run-1.png", "run-front", [20, 40, 650, 800]],
  ["run-1.png", "run-back", [672, 40, 565, 800]],
  ["run-1.png", "run-chest", [8, 860, 436, 368]],
  ["run-1.png", "run-sleeve", [450, 860, 316, 368]],
  ["run-1.png", "run-collar", [780, 860, 462, 368]],
  ["shirts-5.png", "owaveor-front"],
  ["modern-1.png", "modern-back"],
  ["xmas-1.png", "xmas-back"],
  ["shirts-6.png", "xmas-print"],
  ["gym-2.png", "gym-front"],
  ["gym-3.png", "gym-back"],
  ["shirts-4.png", "shirt3-sheet"],
  ["home-2.png", "cat-shorts"],
  ["home-3.png", "cat-shirts"],
  ["home-4.png", "cat-hoodies"],
  ["home-5.png", "cat-pants"],
  ["gym-0.png", "banner"],
];

async function main() {
  for (const [file, name, box] of jobs) {
    let image = sharp(path.join(from, file));
    if (box) image = image.extract({ left: box[0], top: box[1], width: box[2], height: box[3] });
    const info = await image.resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(to, `${name}.webp`));
    console.log(name, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)}kB`);
  }
}
void main();
