import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import MediaLibrary from "./MediaLibrary";

export default async function GalerieAdmin() {
  const [media, categories, tags] = await Promise.all([
    db.media.findMany({ orderBy: [{ position: "asc" }, { createdAt: "desc" }], include: { tags: { select: { id: true } } } }),
    db.category.findMany({ orderBy: { position: "asc" }, include: { services: { orderBy: { position: "asc" }, select: { id: true, name: true, active: true } } } }),
    db.tag.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  const online = media.filter((m) => m.published).length;
  return (
    <div className="max-w-6xl">
      <PageHead
        title="Réalisations"
        sub={`${media.length} réalisation(s), dont ${online} visible(s) sur le site. Classe chaque photo par prestation et par style : ce sont les filtres de la galerie, et les photos de tes prestations.`}
        actions={
          <Link href="/galerie" target="_blank" className="btn btn-ghost btn-sm">
            Voir la galerie ↗
          </Link>
        }
      />
      <MediaLibrary
        initial={media.map((m) => ({
          id: m.id,
          type: m.type as "image" | "video",
          url: m.url,
          thumbUrl: m.thumbUrl,
          width: m.width,
          height: m.height,
          caption: m.caption,
          serviceId: m.serviceId,
          tagIds: m.tags.map((t) => t.id),
          featured: m.featured,
          published: m.published,
        }))}
        categories={categories.map((c) => ({ id: c.id, name: c.name, services: c.services }))}
        tags={tags.map((t) => ({ id: t.id, name: t.name }))}
      />
    </div>
  );
}
