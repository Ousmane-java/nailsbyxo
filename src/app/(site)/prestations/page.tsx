import Link from "next/link";
import SectionTitle from "@/components/site/SectionTitle";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import EveningInfo from "@/components/site/EveningInfo";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { getServiceMedia } from "@/lib/gallery";
import { getSetting } from "@/lib/settings";
import { fillRule } from "@/lib/booking-rules";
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
  const [categories, media, faq, booking] = await Promise.all([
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
    getSetting("faq"),
    getSetting("booking"),
  ]);
  const visible = categories.filter((c) => c.services.length);
  // Univers (Ongles, Mains & pieds, Cils, Épilation…) dans l'ordre des catégories
  const universes: { name: string; id: string; cats: typeof visible }[] = [];
  for (const c of visible) {
    const name = pickEn(lang, c.universe, c.universeEn);
    let u = universes.find((x) => x.name === name);
    if (!u) universes.push((u = { name, id: `u-${universes.length + 1}`, cats: [] }));
    u.cats.push(c);
  }
  const options = new Map<string, number>();
  categories.forEach((c) => c.services.forEach((s) => s.options.forEach((o) => options.set(pickEn(lang, o.name, o.nameEn), o.priceCents))));

  return (
    <div className="pb-24 pt-32 sm:pt-40">
      <div className="mx-auto max-w-5xl px-4 sm:px-8">
        <SectionTitle eyebrow={t("Prestations", "Services")} title={t("Les", "Our")} script={t("tarifs", "prices")} />
        <p data-reveal="up" className="mt-6 max-w-xl text-soft">
          {t(
            "Ongles, mains & pieds, cils, épilation : toute la carte de l'institut. Tu ajoutes tes options (French, nail art, dépose…) au moment de réserver, le prix se met à jour en direct.",
            "Nails, hands & feet, lashes, waxing: the salon's full menu. Add your extras (French, nail art, removal…) when booking and the price updates live.",
          )}
        </p>

        {universes.length > 1 && (
          <nav aria-label={t("Univers", "Categories")} className="sticky top-20 z-20 -mx-4 mt-10 flex gap-2 overflow-x-auto bg-cream/90 px-4 py-3 backdrop-blur sm:top-24 sm:mx-0 sm:rounded-full sm:px-2">
            {universes.map((u) => (
              <a key={u.id} href={`#${u.id}`} className="shrink-0 rounded-full border border-line bg-ivory px-5 py-2 text-sm transition-colors hover:border-bordeaux hover:text-bordeaux">
                {u.name || t("Autres", "Other")}
              </a>
            ))}
          </nav>
        )}

        <div className="mt-12 space-y-24">
          {universes.map((u) => (
          <div key={u.id} id={u.id} className="scroll-mt-40">
            {universes.length > 1 && <h2 data-reveal="fade" className="font-display text-5xl text-bordeaux sm:text-6xl">{u.name || t("Autres", "Other")}</h2>}
            <div className="mt-8 space-y-14">
          {u.cats.map((c) => (
            <section key={c.id} id={c.id} className="scroll-mt-40">
              <h3 data-reveal="fade" className="eyebrow mb-6 text-cherry">{pickEn(lang, c.name, c.nameEn)}</h3>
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
                        {s.compareAtCents && <div className="text-sm text-soft line-through">{euros(s.compareAtCents, lang)}</div>}
                        <div className="font-display text-2xl text-bordeaux sm:text-3xl">{s.priceFrom && <span className="mr-1 text-sm text-soft">{t("dès", "from")}</span>}{euros(s.priceCents, lang)}</div>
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
          </div>
          ))}
        </div>

        {options.size > 0 && (
          <div data-reveal="up" className="card mt-16 p-8">
            <div className="eyebrow mb-4 text-cherry">{t("Options à ajouter en réservant", "Extras to add when booking")}</div>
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

        {faq.items.length > 0 && (
          <section data-reveal="up" className="mt-20">
            <div className="eyebrow mb-3 text-cherry">{t("Questions fréquentes", "FAQ")}</div>
            <h2 className="font-display text-4xl">{t("Bon à savoir", "Good to know")}</h2>
            <div className="mt-8 divide-y divide-line border-y border-line">
              {faq.items.map((x, i) => (
                <details key={i} className="faq group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-xl">
                    {pickEn(lang, x.q, x.qEn)}
                    <span aria-hidden className="text-2xl leading-none text-bordeaux transition-transform duration-300 group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 max-w-2xl leading-relaxed text-ink/75">{fillRule(pickEn(lang, x.a, x.aEn), booking, lang)}</p>
                </details>
              ))}
            </div>
            <p className="mt-6 text-sm text-soft">
              {t("Retards, accompagnants, annulation : ", "Lateness, guests, cancellation: ")}
              <Link href={lp(lang, "/regles")} className="text-bordeaux underline underline-offset-4">{t("toutes les règles de l'institut", "all salon policies")}</Link>.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
