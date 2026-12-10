import Link from "next/link";
import SectionTitle from "@/components/site/SectionTitle";
import { getSetting } from "@/lib/settings";
import EveningInfo from "@/components/site/EveningInfo";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { fillRule } from "@/lib/booking-rules";

export async function generateMetadata() {
  return { title: tr(await getLang())("Infos & règles du salon", "Info & salon policies") };
}

export default async function ReglesPage() {
  const [booking, site, lang] = await Promise.all([getSetting("booking"), getSetting("site"), getLang()]);
  const t = tr(lang);
  return (
    <div className="pb-24 pt-32 sm:pt-40">
      <div className="mx-auto max-w-4xl px-4 sm:px-8">
        <SectionTitle eyebrow={t("Avant ta venue", "Before your visit")} title={t("Infos &", "Info &")} script={t("règles", "policies")} />
        <p data-reveal="up" className="mt-6 max-w-xl text-soft">
          {t(
            "Pour que chaque rendez-vous se passe parfaitement, voici les règles du salon. Tu les acceptes au moment de réserver.",
            "So every appointment goes perfectly, here are the salon policies. You accept them when you book.",
          )}
        </p>
        <div className="mt-14 grid gap-5 sm:grid-cols-2">
          {booking.rules.map((r, i) => (
            <div key={i} data-reveal="up" data-delay={String((i % 2) * 0.08)} className="card p-8">
              <div className="font-signature text-4xl text-cherry">{String(i + 1).padStart(2, "0")}</div>
              <h2 className="mt-3 font-display text-3xl">{pickEn(lang, r.title, r.titleEn)}</h2>
              <p className="mt-3 leading-relaxed text-ink/75">{fillRule(pickEn(lang, r.text, r.textEn), booking, lang)}</p>
            </div>
          ))}
        </div>
        <EveningInfo className="mt-5" />
        <div data-reveal="up" className="mt-14 rounded-[2rem] bg-bordeaux p-10 text-center text-ivory">
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.privateAddress || site.areaLabel)}`} target="_blank" rel="noopener noreferrer" className="font-display text-3xl hover:text-blush">{pickEn(lang, site.areaLabel, site.areaLabelEn)}</a>
          {site.accessInfo && <p className="mt-2 text-ivory/70">{pickEn(lang, site.accessInfo, site.accessInfoEn)}</p>}
          {site.hoursLabel && <p className="mt-1 text-ivory/70">{pickEn(lang, site.hoursLabel, site.hoursLabelEn)}</p>}
          <Link href={lp(lang, "/reserver")} className="btn mt-8 bg-ivory text-bordeaux hover:bg-blush">{t("Réserver", "Book")}</Link>
        </div>
      </div>
    </div>
  );
}
