import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/session";
import { MAX_VIDEO_MB, MIME, deleteUpload, finishDirectVideo, processImage, storeBuffer, stripVideoLocation } from "@/lib/storage";

const MAX_IMAGE_MB = 40;

// Ajout d'une réalisation (photo ou vidéo) depuis l'admin « Réalisations ».
// Champs : file, ou remoteName (vidéo déjà déposée dans Supabase par le navigateur) ; poster (image d'aperçu d'une vidéo, faite par le navigateur), serviceId (facultatif).
export async function POST(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: "Non autorisé" }, { status: 401 });
  try {
    const fd = await req.formData();
    const serviceId = String(fd.get("serviceId") ?? "") || null;
    const remoteName = String(fd.get("remoteName") ?? "");
    const poster = fd.get("poster");
    const posterImage = async () => {
      const p = poster instanceof File && poster.size ? await processImage(Buffer.from(await poster.arrayBuffer()), "site", 1200, 700) : null;
      if (p) await deleteUpload(p.url); // pour une vidéo, seule la petite image d'aperçu sert
      return p;
    };

    let data: { type: string; url: string; thumbUrl: string; width: number; height: number };
    if (remoteName) {
      // Vidéo envoyée directement dans Supabase : on efface sa position GPS
      const url = await finishDirectVideo(remoteName);
      const p = await posterImage();
      data = { type: "video", url, thumbUrl: p?.thumbUrl ?? "", width: p?.width ?? 0, height: p?.height ?? 0 };
    } else {
      const file = fd.get("file");
      if (!(file instanceof File)) return Response.json({ error: "Aucun fichier" }, { status: 400 });
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const mime = MIME[ext] ?? file.type;
      const isVideo = mime.startsWith("video");
      if (!isVideo && !mime.startsWith("image")) return Response.json({ error: `${file.name} : format non accepté` }, { status: 400 });
      if (file.size > (isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB) * 1024 * 1024) {
        return Response.json({ error: `${file.name} : trop lourd (max ${isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB} Mo)` }, { status: 400 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      if (isVideo) {
        stripVideoLocation(buf);
        const url = await storeBuffer(buf, "site", ext);
        const p = await posterImage();
        data = { type: "video", url, thumbUrl: p?.thumbUrl ?? "", width: p?.width ?? 0, height: p?.height ?? 0 };
      } else {
        const img = await processImage(buf, "site");
        data = { type: "image", url: img.url, thumbUrl: img.thumbUrl, width: img.width, height: img.height };
      }
    }

    // Nouvelle réalisation en tête de la galerie (si l'enregistrement échoue, on efface les fichiers écrits)
    let media;
    try {
      const first = await db.media.findFirst({ orderBy: { position: "asc" }, select: { position: true } });
      media = await db.media.create({
        data: { ...data, serviceId, position: (first?.position ?? 1) - 1 },
        include: { tags: { select: { id: true } } },
      });
    } catch (e) {
      await deleteUpload(data.url);
      await deleteUpload(data.thumbUrl);
      throw e;
    }
    revalidatePath("/", "layout");
    return Response.json(media);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Erreur d'envoi" }, { status: 400 });
  }
}
