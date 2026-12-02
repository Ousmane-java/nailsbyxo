import Link from "next/link";
import type { SiteSettings } from "@/lib/settings";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import Cherry from "./Cherry";

export default async function Footer({ site }: { site: SiteSettings }) {
  const lang = await getLang();
  const t = tr(lang);
  const l = (p: string) => lp(lang, p);
  return (
    <footer className="relative mt-auto overflow-hidden bg-bordeaux text-ivory">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-20 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link href={l("/")} aria-label={t("Accueil Nails by XO", "Nails by XO home")} className="font-signature inline-block text-6xl leading-none text-blush transition-opacity hover:opacity-80 sm:text-7xl">
              Nailsbyxo
            </Link>
            <p className="mt-5 max-w-sm font-display text-xl text-ivory/80">{pickEn(lang, site.tagline, site.taglineEn)}</p>
            <Link href={l("/reserver")} className="btn mt-8 border border-ivory/60 text-ivory hover:bg-ivory hover:text-bordeaux">
              {t("Réserver ma pose", "Book my appointment")}
            </Link>
          </div>
          <div>
            <div className="eyebrow mb-4 text-blush">{t("Le salon", "The studio")}</div>
            <p className="font-display text-lg text-ivory/85">{pickEn(lang, site.areaLabel, site.areaLabelEn)}</p>
            <p className="mt-2 text-sm text-ivory/60">{t("Adresse exacte envoyée après réservation.", "Exact address sent once you've booked.")}</p>
            <a href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm underline-offset-4 hover:underline">
              @{site.instagram}
            </a>
          </div>
          <div>
            <div className="eyebrow mb-4 text-blush">{t("Navigation", "Explore")}</div>
            <ul className="space-y-2 font-display text-lg text-ivory/85">
              <li><Link href={l("/prestations")} className="hover:text-blush">{t("Prestations & tarifs", "Services & prices")}</Link></li>
              <li><Link href={l("/galerie")} className="hover:text-blush">{t("Galerie", "Gallery")}</Link></li>
              <li><Link href={l("/regles")} className="hover:text-blush">{t("Infos & règles", "Info & policies")}</Link></li>
              <li><Link href={l("/compte")} className="hover:text-blush">{t("Mon espace", "My account")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-16 flex flex-col items-start justify-between gap-3 border-t border-ivory/15 pt-6 text-xs text-ivory/55 sm:flex-row sm:items-center">
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} Nails by XO · Lyon 9</span>
            <Link href={l("/mentions-legales")} className="hover:text-ivory">{t("Mentions légales", "Legal notice")}</Link>
            <Link href={l("/cgv")} className="hover:text-ivory">{t("CGV", "Terms of sale")}</Link>
            <Link href={l("/confidentialite")} className="hover:text-ivory">{t("Confidentialité", "Privacy")}</Link>
          </span>
          <span className="flex items-center gap-2">
            {t("Site par", "Website by")} Wincom Consulting <Cherry className="h-4 w-4" />
          </span>
        </div>
      </div>
    </footer>
  );
}
