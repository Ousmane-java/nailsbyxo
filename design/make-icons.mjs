// Fabrique les icônes du site à partir du É du logo Élite Beauté (police Pinyon Script) : node design/make-icons.mjs
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const BORDEAUX = "#7B0F1F";
const IVORY = { r: 251, g: 247, b: 242 };

/** N ivoire (à partir du dessin noir sur transparent), à la taille voulue. */
async function glyph(file, size) {
  const alpha = await sharp(file).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).extractChannel("alpha").toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: IVORY } }).joinChannel(alpha).png().toBuffer();
}

/** Icône carrée : fond bordeaux (arrondi ou non), N centré occupant `scale` de la largeur. */
async function icon(size, { file, scale = 0.8, radius = 0.22 }) {
  const r = Math.round(size * radius);
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="${BORDEAUX}"/></svg>`);
  const g = await glyph(file, Math.round(size * scale));
  const off = Math.round((size - Math.round(size * scale)) / 2);
  return sharp(bg).composite([{ input: g, left: off, top: off }]).png().toBuffer();
}

/** Fichier .ico contenant plusieurs PNG (lu par tous les navigateurs, Windows inclus). */
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, data }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

const thin = "design/e-logo.png";
const bold = "design/e-logo-epais.png"; // plus lisible en toute petite taille

const small = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await icon(size, { file: bold, scale: 0.86 }) })));
await writeFile("src/app/favicon.ico", ico(small));
await writeFile("src/app/icon.png", await icon(512, { file: thin }));
await writeFile("src/app/apple-icon.png", await icon(180, { file: thin, radius: 0, scale: 0.74 })); // iOS arrondit lui-même
await writeFile("public/icon-192.png", await icon(192, { file: thin }));
await writeFile("public/icon-512.png", await icon(512, { file: thin }));
await writeFile("public/icon-maskable-512.png", await icon(512, { file: thin, radius: 0, scale: 0.6 })); // zone sûre Android
console.log("Icônes générées");
