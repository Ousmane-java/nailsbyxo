import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp, { type Metadata, type Sharp } from "sharp";

// Fichiers envoyés (réalisations, grand visuel, photos des prestations, photos d'inspiration).
// Avec SUPABASE_URL + SUPABASE_SECRET_KEY : Supabase Storage. Sinon : dossier local ./uploads (développement).
//  - « site »  : espace PUBLIC (images et vidéos du site), servi directement par Supabase ;
//  - « inspi » : espace PRIVÉ (photos d'inspiration des clientes), lu via /api/media/inspi/… (lien temporaire).
export const UPLOAD_DIR = path.join(process.cwd(), "uploads");

export const MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
  avif: "image/avif", heic: "image/heic", heif: "image/heif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
};

export type Folder = "site" | "inspi";

const SB = process.env.SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY;
export const remoteStorage = !!(SB && KEY);
/** Taille maximale d'une vidéo (Supabase gratuit : 50 Mo par fichier). */
export const MAX_VIDEO_MB = remoteStorage ? 50 : 150;

const auth = () => ({ Authorization: `Bearer ${KEY}`, apikey: KEY! });
const publicUrl = (name: string) => `${SB}/storage/v1/object/public/site/${name}`;
const BUCKETS: Record<Folder, { public: boolean; maxMb: number; mime: string[] }> = {
  site: { public: true, maxMb: 50, mime: ["image/*", "video/*"] },
  inspi: { public: false, maxMb: 10, mime: ["image/*"] },
};

async function sb(pathname: string, init: RequestInit & { json?: unknown } = {}) {
  const { json, ...rest } = init;
  const res = await fetch(`${SB}/storage/v1${pathname}`, {
    ...rest,
    headers: { ...auth(), ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  return res;
}

// Crée les deux espaces au premier envoi s'ils n'existent pas encore (une seule fois par démarrage).
let bucketsReady: Promise<void> | null = null;
function ensureBuckets() {
  bucketsReady ??= (async () => {
    for (const [id, b] of Object.entries(BUCKETS)) {
      const exists = await sb(`/bucket/${id}`);
      if (exists.ok) continue;
      const res = await sb("/bucket", { method: "POST", json: { id, name: id, public: b.public, file_size_limit: b.maxMb * 1024 * 1024, allowed_mime_types: b.mime } });
      if (!res.ok && res.status !== 409) throw new Error(`Stockage indisponible (${res.status})`);
    }
  })().catch((e) => {
    bucketsReady = null;
    throw e;
  });
  return bucketsReady;
}

/** Adresse publique d'un fichier, selon l'espace. */
function addressOf(folder: Folder, name: string) {
  return remoteStorage && folder === "site" ? publicUrl(name) : `/api/media/${folder}/${name}`;
}

/** Retrouve l'espace et le nom d'un fichier à partir de son adresse. */
export function locate(url: string | null | undefined): { folder: Folder; name: string } | null {
  if (!url) return null;
  const local = url.match(/^\/api\/media\/(site|inspi)\/([\w-]+\.[a-z0-9]+)$/i);
  if (local) return { folder: local[1] as Folder, name: local[2] };
  const prefix = SB ? `${SB}/storage/v1/object/public/site/` : null;
  const name = prefix && url.startsWith(prefix) ? url.slice(prefix.length) : "";
  return /^[\w-]+\.[a-z0-9]+$/i.test(name) ? { folder: "site", name } : null;
}

/** Écrit un fichier et renvoie son adresse. */
export async function storeBuffer(buf: Buffer, folder: Folder, ext: string, name = `${randomUUID()}.${ext}`) {
  if (remoteStorage) {
    await ensureBuckets();
    const res = await sb(`/object/${folder}/${name}`, {
      method: "POST",
      headers: { "Content-Type": MIME[ext] ?? "application/octet-stream", "cache-control": "max-age=31536000", "x-upsert": "true" },
      body: new Uint8Array(buf),
    });
    if (!res.ok) throw new Error(`Envoi vers le stockage impossible (${res.status})`);
    return addressOf(folder, name);
  }
  const dir = path.join(UPLOAD_DIR, folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  return addressOf(folder, name);
}

/** Lit un fichier déjà stocké (ex. vidéo envoyée directement par le navigateur). */
export async function readStored(folder: Folder, name: string) {
  if (remoteStorage) {
    const res = await sb(`/object/${folder}/${name}`);
    if (!res.ok) throw new Error("Fichier introuvable dans le stockage");
    return Buffer.from(await res.arrayBuffer());
  }
  return readFile(path.join(UPLOAD_DIR, folder, name));
}

/** Supprime un fichier envoyé (sans erreur s'il n'existe plus). */
export async function deleteUpload(url: string | null | undefined) {
  const f = locate(url);
  if (!f) return;
  if (remoteStorage) await sb(`/object/${f.folder}`, { method: "DELETE", json: { prefixes: [f.name] } }).catch(() => {});
  else await unlink(path.join(UPLOAD_DIR, f.folder, f.name)).catch(() => {});
}

/** Lien temporaire vers un fichier privé (photos d'inspiration). */
export async function signedUrl(folder: Folder, name: string, seconds = 3600) {
  const res = await sb(`/object/sign/${folder}/${name}`, { method: "POST", json: { expiresIn: seconds } });
  if (!res.ok) return null;
  const { signedURL } = (await res.json()) as { signedURL: string };
  return `${SB}/storage/v1${signedURL}`;
}

/**
 * Envoi direct du navigateur vers le stockage, pour les vidéos (Vercel limite une requête à 4,5 Mo).
 * Renvoie l'adresse où le navigateur dépose le fichier, et son nom.
 */
export async function createDirectUpload(ext: string) {
  if (!remoteStorage) return null;
  await ensureBuckets();
  const name = `${randomUUID()}.${ext}`;
  const res = await sb(`/object/upload/sign/site/${name}`, { method: "POST", json: {} });
  if (!res.ok) throw new Error(`Envoi impossible (${res.status})`);
  const { url } = (await res.json()) as { url: string };
  return { name, uploadUrl: `${SB}/storage/v1${url}` };
}

/** Termine un envoi direct de vidéo : efface la position GPS, puis remplace le fichier. */
export async function finishDirectVideo(name: string) {
  if (!/^[\w-]+\.(mp4|mov|webm|m4v)$/i.test(name)) throw new Error("Fichier invalide");
  const buf = await readStored("site", name);
  if (stripVideoLocation(buf)) await storeBuffer(buf, "site", name.split(".").pop()!, name);
  return addressOf("site", name);
}

/**
 * Photo prête pour le web : remise dans le bon sens, SANS ses métadonnées (position GPS, appareil…),
 * convertie en WebP. Une grande version (affichage en grand) et une petite (grilles, vignettes).
 */
export async function processImage(input: Buffer, folder: Folder, big = 1800, small = 700) {
  let img: Sharp;
  let meta: Metadata;
  try {
    img = sharp(input, { failOn: "none" }).rotate(); // rotate() applique l'orientation EXIF ; sharp n'écrit aucune métadonnée en sortie
    meta = await img.metadata();
  } catch {
    throw new Error("Image illisible. Si c'est une photo iPhone (HEIC), exporte-la en JPEG.");
  }
  const large = await img.clone().resize({ width: big, height: big, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  // small = 0 : pas de petite version (photo affichée seule)
  const thumb = small ? await img.clone().resize({ width: small, height: small, fit: "inside", withoutEnlargement: true }).webp({ quality: 76 }).toBuffer() : null;
  return {
    url: await storeBuffer(large.data, folder, "webp"),
    thumbUrl: thumb ? await storeBuffer(thumb, folder, "webp") : "",
    width: large.info.width,
    height: large.info.height,
    sourceFormat: meta.format,
  };
}

/**
 * Vidéo : efface la position GPS enregistrée par les téléphones (format ISO 6709, ex. « +45.7797+004.8051+170.0/ »).
 * Les chiffres sont remplacés par des zéros à la même place : le fichier garde exactement la même structure.
 */
export function stripVideoLocation(buf: Buffer) {
  const text = buf.toString("latin1");
  const re = /[+-]\d{2}\.\d{3,}[+-]\d{3}\.\d{3,}(?:[+-]\d+(?:\.\d+)?)?(?:CRS[^/]*)?\//g;
  let m: RegExpExecArray | null;
  let found = 0;
  while ((m = re.exec(text))) {
    buf.write(m[0].replace(/\d/g, "0"), m.index, "latin1");
    found++;
  }
  return found;
}

/** Envoi simple (grand visuel, photo de prestation, photo d'inspiration) : même nettoyage que les réalisations. */
export async function saveUpload(file: File, folder: Folder, allow: ("image" | "video")[], maxMb: number) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const mime = MIME[ext];
  if (!mime || !allow.some((a) => mime.startsWith(a))) throw new Error("Format de fichier non accepté");
  if (file.size > maxMb * 1024 * 1024) throw new Error(`Fichier trop lourd (max ${maxMb} Mo)`);
  const buf = Buffer.from(await file.arrayBuffer());
  if (mime.startsWith("video")) {
    stripVideoLocation(buf);
    return { url: await storeBuffer(buf, folder, ext), type: "video" as const };
  }
  if (ext === "gif") return { url: await storeBuffer(buf, folder, ext), type: "image" as const };
  const img = await processImage(buf, folder, 2400, 0);
  return { url: img.url, type: "image" as const };
}
