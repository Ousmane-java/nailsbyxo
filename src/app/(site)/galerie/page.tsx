import Link from "next/link";
import SectionTitle from "@/components/site/SectionTitle";
import GalleryGrid from "@/components/site/GalleryGrid";
import Cherry from "@/components/site/Cherry";
import { getGallery } from "@/lib/gallery";
import { getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";

export async function generateMetadata() {
  const t = tr(await getLang());
  return {
    title: t("Galerie · Réalisations", "Gallery · Our work"),
    description: t("Poses gel, French, baby boomer, nail art : toutes les réalisations de Nails by XO à Lyon 9.", "Gel sets, French, baby boomer, nail art: all of Nails by XO's work in Lyon 9."),
  };
}

export default async function GaleriePage({ searchParams }: PageProps<"/galerie">) {
  const [lang, sp, site] = await Promise.all([getLang(), searchParams, getSetting("site")]);
  const t = tr(lang);
  const { items, services, tags } = await getGallery(lang);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

  return (
    <div className="pb-24 pt-32 sm:pt-40">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <SectionTitle eyebrow={t("Galerie", "Gallery")} title={t("Mes", "My")} script={t("réalisations", "work")} />
            <p data-reveal="up" className="mt-6 max-w-xl text-soft">
              {t(
                "Filtre par prestation ou par style, ouvre une photo en grand, et réserve le look qui te plaît en un clic.",
                "Filter by service or style, open any photo full screen, and book the look you love in one click.",
              )}
            </p>
          </div>
          {site.instagram && (
            <a data-reveal="fade" href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" className="btn btn-ghost">
              @{site.instagram}
            </a>
          )}
        </div>

        <div className="mt-12">
          {items.length ? (
            <GalleryGrid items={items} services={services} tags={tags} filters initialService={one(sp.prestation)} initialTag={one(sp.style)} />
          ) : (
            <div className="flex flex-col items-center gap-6 rounded-[2.5rem] bg-[linear-gradient(160deg,#7b0f1f,#2a1d1d)] px-6 py-24 text-center text-ivory">
              <Cherry className="floaty h-16 w-16 opacity-80" />
              <p className="font-display text-3xl">{t("Les premières réalisations arrivent très vite.", "The first pieces are coming very soon.")}</p>
              <Link href={lp(lang, "/reserver")} className="btn bg-ivory text-bordeaux">{t("Réserver ma pose", "Book my set")}</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
