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
            <Link href={l("/")} aria-label={t("Accueil Élite Beauté Paris", "Élite Beauté Paris home")} className="font-signature inline-block -rotate-[4deg] text-7xl leading-none text-blush transition-opacity hover:opacity-80 sm:text-8xl">
              Élite Beauté
            </Link>
            <div className="mt-6 flex items-center gap-3">
              <span className="h-px w-10 bg-blush/60" />
              <p className="text-[0.7rem] uppercase tracking-[0.28em] text-ivory/75">{pickEn(lang, site.tagline, site.taglineEn)}</p>
            </div>
            <Link href={l("/reserver")} className="btn mt-8 border border-ivory/60 text-ivory hover:bg-ivory hover:text-bordeaux">
              {t("Réserver", "Book now")}
            </Link>
          </div>
          <div>
            <div className="eyebrow mb-4 text-blush">{t("L'institut", "The salon")}</div>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.privateAddress || site.areaLabel)}`} target="_blank" rel="noopener noreferrer" className="font-display text-lg text-ivory/85 hover:text-blush">{pickEn(lang, site.areaLabel, site.areaLabelEn)}</a>
            {site.accessInfo && <p className="mt-1 text-sm text-ivory/60">{pickEn(lang, site.accessInfo, site.accessInfoEn)}</p>}
            {site.hoursLabel && <p className="mt-1 text-sm text-ivory/60">{pickEn(lang, site.hoursLabel, site.hoursLabelEn)}</p>}
            {(site.instagram || site.tiktok) && (
              <div className="mt-5 flex items-center gap-3">
                {site.instagram && (
                  <a href={`https://www.instagram.com/${encodeURIComponent(site.instagram)}/`} target="_blank" rel="noopener noreferrer" aria-label={`Instagram @${site.instagram}`} title={`Instagram @${site.instagram}`} className="social-icon">
                    <InstagramIcon />
                  </a>
                )}
                {site.tiktok && (
                  <a href={`https://www.tiktok.com/@${encodeURIComponent(site.tiktok)}`} target="_blank" rel="noopener noreferrer" aria-label={`TikTok @${site.tiktok}`} title={`TikTok @${site.tiktok}`} className="social-icon">
                    <TikTokIcon />
                  </a>
                )}
              </div>
            )}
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
            <span>© {new Date().getFullYear()} Élite Beauté Paris · Paris 11</span>
            <Link href={l("/mentions-legales")} className="hover:text-ivory">{t("Mentions légales", "Legal notice")}</Link>
            <Link href={l("/cgv")} className="hover:text-ivory">{t("CGV", "Terms of sale")}</Link>
            <Link href={l("/confidentialite")} className="hover:text-ivory">{t("Confidentialité", "Privacy")}</Link>
          </span>
          <span className="flex items-center gap-2">
            {t("Site par", "Website by")}{" "}
            <a href="https://www.wincomconsulting.com/" target="_blank" rel="noopener" className="underline decoration-ivory/30 underline-offset-4 transition-colors hover:text-ivory hover:decoration-ivory">
              Wincom Consulting
            </a>
            <Cherry className="h-4 w-4" />
          </span>
        </div>
      </div>
    </footer>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M16.6 2.5c.3 2.3 1.6 3.8 3.9 4v2.7c-1.4.1-2.6-.3-3.9-1.1v5.9c0 3.9-2.9 6.5-6.4 6.5-3.6 0-6.1-2.8-6.1-6 0-3.7 3.2-6.5 7.1-5.9v2.9c-1.8-.4-3.9.6-3.9 2.9 0 1.7 1.3 3.1 3 3.1 1.8 0 3-1.3 3-3.4V2.5h3.3z" />
    </svg>
  );
}
