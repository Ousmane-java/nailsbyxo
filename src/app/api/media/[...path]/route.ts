import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { MIME, UPLOAD_DIR, locate, remoteStorage, signedUrl } from "@/lib/storage";

// Sert les fichiers envoyés depuis l'admin, avec support "Range" (nécessaire pour la vidéo sur iPhone).
export async function GET(req: Request, ctx: RouteContext<"/api/media/[...path]">) {
  const parts = (await ctx.params).path;

  // Supabase : photo d'inspiration (privée) -> lien temporaire ; fichier du site -> son adresse publique.
  if (remoteStorage) {
    const f = locate(`/api/media/${parts.join("/")}`);
    if (!f) return new Response("Not found", { status: 404 });
    const target = f.folder === "inspi" ? await signedUrl("inspi", f.name, 3600) : `${process.env.SUPABASE_URL}/storage/v1/object/public/site/${f.name}`;
    if (!target) return new Response("Not found", { status: 404 });
    return Response.redirect(target, f.folder === "inspi" ? 302 : 301);
  }

  const file = path.join(UPLOAD_DIR, ...parts);
  if (!file.startsWith(UPLOAD_DIR + path.sep)) return new Response("Not found", { status: 404 });

  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const type = MIME[(file.split(".").pop() || "").toLowerCase()] ?? "application/octet-stream";
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
  };

  const range = req.headers.get("range");
  const m = range?.match(/bytes=(\d*)-(\d*)/);
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
