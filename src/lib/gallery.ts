import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { pickEn, type Lang } from "./i18n";

// Réalisations prêtes pour le site (galerie, accueil, prestations, réservation), dans la langue voulue.

export type GalleryMedia = {
  id: string;
  type: "image" | "video";
  url: string;
  thumb: string;
  w: number;
  h: number;
  caption: string;
  serviceId: string | null;
  serviceName: string;
  tagIds: string[];
};

const include = {
  tags: { select: { id: true }, orderBy: { position: "asc" } },
  service: { select: { id: true, name: true, nameEn: true, active: true } },
} satisfies Prisma.MediaInclude;

type Row = Prisma.MediaGetPayload<{ include: typeof include }>;

function toItem(m: Row, lang: Lang): GalleryMedia {
  const service = m.service?.active ? m.service : null; // une prestation masquée ne se réserve pas
  return {
    id: m.id,
    type: m.type === "video" ? "video" : "image",
    url: m.url,
    thumb: m.thumbUrl || (m.type === "image" ? m.url : ""),
    w: m.width || 4,
    h: m.height || 5,
    caption: pickEn(lang, m.caption, m.captionEn),
    serviceId: service?.id ?? null,
    serviceName: service ? pickEn(lang, service.name, service.nameEn) : "",
    tagIds: m.tags.map((t) => t.id),
  };
}

/** Toute la galerie publiée + les filtres utiles (seulement ceux qui ont des réalisations). */
export async function getGallery(lang: Lang) {
  const [rows, tags, categories] = await Promise.all([
    db.media.findMany({ where: { published: true }, orderBy: [{ position: "asc" }, { createdAt: "desc" }], include }),
    db.tag.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }] }),
    db.category.findMany({ orderBy: { position: "asc" }, include: { services: { where: { active: true }, orderBy: { position: "asc" } } } }),
  ]);
  const items = rows.map((r) => toItem(r, lang));
  const count = (f: (m: GalleryMedia) => boolean) => items.filter(f).length;
  return {
    items,
    services: categories.flatMap((c) =>
      c.services
        .map((s) => ({ id: s.id, name: pickEn(lang, s.name, s.nameEn), count: count((m) => m.serviceId === s.id) }))
        .filter((s) => s.count > 0),
    ),
    tags: tags
      .map((t) => ({ id: t.id, name: pickEn(lang, t.name, t.nameEn), count: count((m) => m.tagIds.includes(t.id)) }))
      .filter((t) => t.count > 0),
  };
}

/** Sélection de l'accueil : les réalisations « ★ Accueil », sinon les plus récentes. */
export async function getFeatured(lang: Lang, max = 9) {
  const order = [{ position: "asc" as const }, { createdAt: "desc" as const }];
  // Les trois lectures partent en même temps
  const [featured, latest, total] = await Promise.all([
    db.media.findMany({ where: { published: true, featured: true }, orderBy: order, include, take: max }),
    db.media.findMany({ where: { published: true }, orderBy: order, include, take: max }),
    db.media.count({ where: { published: true } }),
  ]);
  return { items: (featured.length ? featured : latest).map((r) => toItem(r, lang)), total };
}

/** Réalisations par prestation (pour les cartes Prestations et la réservation). */
export async function getServiceMedia(lang: Lang, perService = 8) {
  const rows = await db.media.findMany({
    where: { published: true, serviceId: { not: null } },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    include,
  });
  const map: Record<string, GalleryMedia[]> = {};
  for (const r of rows) {
    const item = toItem(r, lang);
    if (!item.serviceId) continue;
    const list = (map[item.serviceId] ??= []);
    if (list.length < perService) list.push(item);
  }
  return map;
}
