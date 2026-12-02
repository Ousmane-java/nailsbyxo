import { saveUpload } from "@/lib/storage";

// Photo d'inspiration envoyée par la cliente pendant la réservation (images seulement, 10 Mo max).
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Aucun fichier" }, { status: 400 });
    const saved = await saveUpload(file, "inspi", ["image"], 10);
    return Response.json(saved);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Erreur d'envoi" }, { status: 400 });
  }
}
