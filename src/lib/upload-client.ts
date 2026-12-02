"use client";

import { startVideoUpload } from "@/app/admin/actions";

// Envoi de fichiers depuis le navigateur, compatible avec la limite de 4,5 Mo par requête de Vercel :
//  - grosses photos : allégées ici avant l'envoi (le serveur les nettoie et les convertit ensuite) ;
//  - vidéos (admin) : déposées directement dans Supabase, puis le serveur efface leur position GPS.

import { extOf, isVideoFile, shrinkImage } from "./image-client";

/**
 * Envoie un fichier de l'admin à `endpoint` (FormData), avec des champs en plus.
 * Une vidéo passe par l'envoi direct quand Supabase est branché (champ `remoteName` au lieu de `file`).
 */
export async function adminSend(endpoint: string, file: File, extra: Record<string, string | Blob> = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  if (isVideoFile(file)) {
    const up = await startVideoUpload(extOf(file) || "mp4");
    if (up) {
      if (file.size > up.maxMb * 1024 * 1024) throw new Error(`vidéo trop lourde (max ${up.maxMb} Mo)`);
      const put = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type || "video/mp4" }, body: file });
      if (!put.ok) throw new Error("envoi de la vidéo impossible");
      fd.append("remoteName", up.name);
    } else fd.append("file", file);
  } else fd.append("file", await shrinkImage(file));
  const res = await fetch(endpoint, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({ error: "Réponse illisible du serveur" }));
  if (!res.ok) throw new Error(data.error || "Envoi impossible");
  return data;
}
