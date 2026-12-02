"use client";

// Préparation des fichiers dans le navigateur (utilisable sur le site public comme dans l'admin).

export const extOf = (f: File) => (f.name.split(".").pop() || "").toLowerCase();
export const isVideoFile = (f: File) => f.type.startsWith("video") || ["mp4", "mov", "webm", "m4v"].includes(extOf(f));

/** Photo de plus de 3,5 Mo : redimensionnée (2400 px max) et réencodée en JPEG, dans le bon sens. */
export async function shrinkImage(file: File, maxSide = 2400, limit = 3.5 * 1024 * 1024) {
  if (isVideoFile(file) || extOf(file) === "gif" || file.size <= limit) return file;
  try {
    const bmp = await createImageBitmap(file);
    const r = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * r);
    c.height = Math.round(bmp.height * r);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // le serveur dira si le fichier est illisible
  }
}
