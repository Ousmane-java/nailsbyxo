import Link from "next/link";
import SectionTitle from "@/components/site/SectionTitle";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import EveningInfo from "@/components/site/EveningInfo";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { getServiceMedia } from "@/lib/gallery";
import ServicePhotos from "@/components/site/ServicePhotos";

export async function generateMetadata() {
  return { title: tr(await getLang())("Prestations & tarifs", "Services & prices") };
}

function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
}

export default async function PrestationsPage() {
  const lang = await getLang();
  const t = tr(lang);
  const [categories, media] = await Promise.all([
    db.category.findMany({
      orderBy: { position: "asc" },
      include: {
        services: {
          where: { active: true },
          orderBy: { position: "asc" },
          include: { options: { where: { active: true } } },
        },
      },
    }),
    getServiceMedia(lang, 24),
  ]);
  const options = new Map<string, number>();
  categories.forEach((c) => c.services.forEach((s) => s.options.forEach((o) => options.set(pickEn(lang, o.name, o.nameEn), o.priceCents))));

  return (
    <div className="pb-24 pt-32 sm:pt-40">
      <div className="mx-auto max-w-5xl px-4 sm:px-8">
        <SectionTitle eyebrow={t("Prestations", "Services")} title={t("Les", "Our")} script={t("tarifs", "prices")} />
        <p data-reveal="up" className="mt-6 max-w-xl text-soft">
          {t(
            "Toutes les poses sont réalisées en méthode gel. Tu choisis tes options au moment de réserver, le prix se met à jour en direct.",
            "Every set is done with the gel method. You pick your extras when booking and the price updates live.",
          )}
        </p>

        <div className="mt-16 space-y-16">
          {categories.filter((c) => c.services.length).map((c) => (
            <section key={c.id} id={c.id} className="scroll-mt-28">
              <h2 data-reveal="fade" className="eyebrow mb-6 text-cherry">{pickEn(lang, c.name, c.nameEn)}</h2>
              <ul className="divide-y divide-line border-y border-line">
                {c.services.map((s, i) => (
                  <li key={s.id} data-reveal="up" data-delay={String(i * 0.05)} className="group flex items-center gap-4 py-5 transition-colors hover:bg-ivory sm:gap-6 sm:px-4">
                    <ServicePhotos cover={s.imageUrl} items={media[s.id] ?? []} name={pickEn(lang, s.name, s.nameEn)} className="h-24 w-20 sm:h-28 sm:w-24" />
                    <Link href={lp(lang, `/reserver?prestation=${s.id}`)} className="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-2xl leading-tight transition-colors group-hover:text-bordeaux sm:text-3xl">{pickEn(lang, s.name, s.nameEn)}</div>
                        {s.description && <p className="mt-1 text-sm text-soft">{pickEn(lang, s.description, s.descriptionEn)}</p>}
                        <div className="mt-2 text-xs uppercase tracking-[0.16em] text-soft">{duration(s.durationMin)}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-display text-2xl text-bordeaux sm:text-3xl">{euros(s.priceCents, lang)}</div>
                        <div className="mt-1 text-xs text-soft sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">{t("Réserver →", "Book →")}</div>
                      </div>
                    </Link>
                    {(media[s.id]?.length ?? 0) > 0 && (
                      <Link href={lp(lang, `/galerie?prestation=${s.id}`)} className="hidden shrink-0 text-xs text-soft underline underline-offset-4 hover:text-bordeaux lg:block">
                        {t("Réalisations", "Our work")}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {options.size > 0 && (
          <div data-reveal="up" className="card mt-16 p-8">
            <div className="eyebrow mb-4 text-cherry">Options</div>
            <div className="flex flex-wrap gap-3">
              {[...options].map(([name, cents]) => (
                <span key={name} className="rounded-full border border-line bg-cream px-4 py-2 text-sm">
                  {name} <span className="text-bordeaux">+{euros(cents, lang)}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <EveningInfo className="mt-8" />

        <p data-reveal="fade" className="mt-10 text-center text-sm text-soft">
          {t("Pas de pédicure. Une question sur un tarif ? Écris-moi sur Instagram, réponse sous 24h.", "No pedicures. A question about pricing? Message me on Instagram, I reply within 24 hours.")}
        </p>
      </div>
    </div>
  );
}
