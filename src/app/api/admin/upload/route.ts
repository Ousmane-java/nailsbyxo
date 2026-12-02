import { getAdmin } from "@/lib/session";
import { finishDirectVideo, saveUpload } from "@/lib/storage";

// Envoi de fichiers depuis l'admin (héros, galerie, prestations) : images et vidéos (les vidéos passent par l'envoi direct quand Supabase est branché).
export async function POST(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: "Non autorisé" }, { status: 401 });
  try {
    const fd = await req.formData();
    const remoteName = String(fd.get("remoteName") ?? "");
    if (remoteName) return Response.json({ url: await finishDirectVideo(remoteName), type: "video" }); // vidéo déjà dans Supabase
    const file = fd.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Aucun fichier" }, { status: 400 });
    return Response.json(await saveUpload(file, "site", ["image", "video"], 200));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Erreur d'envoi" }, { status: 400 });
  }
}
