import "server-only";
import { db } from "./db";
import { getSetting } from "./settings";

/**
 * Photo de chaque catégorie pour les cartes de l'accueil :
 * 1. celle choisie dans l'admin (Prestations → photo de la catégorie) ;
 * 2. sinon une réalisation de la catégorie (★ Accueil d'abord, puis l'ordre de la galerie) ;
 * 3. sinon la photo principale d'une de ses prestations ;
 * sinon rien (la carte garde son design texte).
 */
export async function getCategoryPhotos(categoryIds: string[]) {
  const [chosen, media, services] = await Promise.all([
    getSetting("categoryPhotos"),
    db.media.findMany({
      where: { published: true, service: { categoryId: { in: categoryIds }, active: true } },
      orderBy: [{ featured: "desc" }, { position: "asc" }, { createdAt: "desc" }],
      select: { type: true, url: true, thumbUrl: true, service: { select: { categoryId: true } } },
    }),
    db.service.findMany({
      where: { categoryId: { in: categoryIds }, active: true, imageUrl: { not: null } },
      orderBy: { position: "asc" },
      select: { categoryId: true, imageUrl: true },
    }),
  ]);
  const photos: Record<string, string | null> = {};
  for (const id of categoryIds) {
    const fromMedia = media.find((m) => m.service?.categoryId === id && (m.thumbUrl || m.type === "image"));
    const fromService = services.find((s) => s.categoryId === id && s.imageUrl);
    photos[id] = chosen.byId[id] || fromMedia?.thumbUrl || fromMedia?.url || fromService?.imageUrl || null;
  }
  return photos;
}
