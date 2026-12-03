import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { weekdays } from "@/lib/time";
import { getLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { fmtSlot } from "@/lib/booking-rules";
import { nextEveningSlot } from "@/lib/slots";
import Link from "next/link";
import { lp } from "@/lib/i18n";

/**
 * Encadré « Rendez-vous de soirée » : jours ouverts tard et majoration (réglés dans Admin → Planning),
 * + la prochaine soirée vraiment réservable. Rien si aucun jour n'a de majoration.
 */
export default async function EveningInfo({ className = "" }: { className?: string }) {
  const days = await db.workDay.findMany({
    where: { isOpen: true, surchargeCents: { gt: 0 }, surchargeFrom: { not: null } },
    orderBy: { weekday: "asc" },
  });
  if (!days.length) return null;
  const [lang, next] = await Promise.all([getLang(), nextEveningSlot()]);
  const t = tr(lang);
  // « Tous les jeudis » / « Every Thursday » : une habitude, pas une date
  const every = (wd: number) => {
    const name = weekdays(lang)[wd];
    return lang === "en" ? `Every ${name}` : `Tous les ${name.toLowerCase()}s`;
  };
  const nextLabel = next
    ? new Date(`${next.date}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    : "";
  const h = (x: string) => fmtSlot(x, lang);
  const order = [1, 2, 3, 4, 5, 6, 0];
  days.sort((a, b) => order.indexOf(a.weekday) - order.indexOf(b.weekday));
  return (
    <div data-reveal="up" className={`relative overflow-hidden rounded-[2rem] bg-ink p-8 text-ivory ${className}`}>
      <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-cherry/40 blur-3xl" />
      <div className="relative">
        <div className="eyebrow text-blush">{t("Rendez-vous de soirée", "Evening appointments")}</div>
        <div className="mt-2 font-display text-3xl">{t("Envie d'une pose après le travail ?", "Fancy a set after work?")}</div>
        <ul className="mt-5 space-y-2">
          {days.map((d) => (
            <li key={d.weekday} className="flex flex-wrap items-baseline gap-x-3 border-b border-ivory/10 pb-2 text-sm">
              <span className="font-display text-xl">{every(d.weekday)}</span>
              <span className="text-ivory/70">{t("jusqu'à", "until")} {h(d.closeTime)}</span>
              <span className="ml-auto text-blush">{t("dès", "from")} {h(d.surchargeFrom!)} · +{euros(d.surchargeCents, lang)}</span>
            </li>
          ))}
        </ul>
        {next ? (
          <Link href={`${lp(lang, "/reserver")}?date=${next.date}`} className="mt-5 inline-flex flex-wrap items-baseline gap-x-2 text-sm text-ivory/80 hover:text-ivory">
            {t("Prochaine soirée disponible :", "Next available evening:")}
            <span className="font-display text-lg text-blush underline decoration-blush/40 underline-offset-4">{nextLabel}</span>
            <span aria-hidden>→</span>
          </Link>
        ) : (
          <p className="mt-5 text-sm text-ivory/60">{t("Soirées complètes pour le moment.", "Evenings are fully booked for now.")}</p>
        )}
      </div>
    </div>
  );
}
