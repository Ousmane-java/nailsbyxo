import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { addDays, fmtDateTime, fmtTime, parisParts, todayParis } from "@/lib/time";
import Cherry from "@/components/site/Cherry";
import AutoConfirm from "./AutoConfirm";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await getLang())("Je confirme ma venue", "I confirm I'm coming") };
}

// Lien du bouton « Je confirme ma venue » des e-mails.
// La confirmation part depuis le navigateur (JS) : les antivirus qui ouvrent les liens ne confirment pas à la place de la cliente.
export default async function ConfirmerPage({ params }: PageProps<"/reservation/[token]/confirmer">) {
  const { token } = await params;
  const b = await db.booking.findUnique({ where: { token }, include: { client: true, service: true } });
  if (!b) notFound();
  const lang = await getLang();
  const t = tr(lang);
  const l = (p: string) => lp(lang, p);

  const day = parisParts(b.startsAt).date;
  const today = todayParis();
  const rel = day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : null;
  const when = rel === "today" ? t("Aujourd'hui", "Today") : rel === "tomorrow" ? t("Demain", "Tomorrow") : null;
  const hello = rel === "today" ? t("À tout à l'heure", "See you later") : rel === "tomorrow" ? t("À demain", "See you tomorrow") : t("À très vite", "See you soon");
  const usable = b.status === "CONFIRMED" && b.startsAt > new Date();

  return (
    <div className="mx-auto max-w-xl px-4 pb-24 pt-32 text-center sm:pt-40">
      {usable ? (
        <AutoConfirm token={token} already={!!b.clientConfirmedAt}>
          <Cherry className="floaty mx-auto h-20 w-20" />
          <h1 className="mt-6 font-display text-6xl sm:text-7xl">{hello}</h1>
          <div className="font-signature text-5xl text-bordeaux sm:text-6xl">{b.client.firstName} 💋</div>
          <p className="mx-auto mt-6 max-w-sm text-lg text-ink/75">
            {t("Ta venue est bien confirmée. J'ai hâte de m'occuper de tes mains.", "You're confirmed. I can't wait to take care of your hands.")}
          </p>
          <div className="card mx-auto mt-10 max-w-sm p-6 text-left">
            <div className="label">{t("Ton rendez-vous", "Your appointment")}</div>
            <div className="font-display text-2xl">{pickEn(lang, b.service.name, b.service.nameEn)}</div>
            <div className="mt-1 text-soft first-letter:uppercase">
              {when ? `${when} ${t("à", "at")} ${fmtTime(b.startsAt, lang)}` : fmtDateTime(b.startsAt, lang)}
            </div>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={`/api/ics/${token}`} className="btn btn-ghost">{t("Ajouter à mon calendrier", "Add to my calendar")}</a>
            <Link href={l(`/reservation/${token}`)} className="btn btn-ghost">{t("Voir mon rendez-vous", "View my appointment")}</Link>
          </div>
        </AutoConfirm>
      ) : (
        <>
          {b.status === "AWAITING" ? (
            <>
              <h1 className="font-display text-5xl">{t("Presque prêt 🤍", "Almost there 🤍")}</h1>
              <p className="mt-4 text-soft">
                {t(
                  "Ton rendez-vous n'est pas encore confirmé de mon côté. Tu recevras l'e-mail de confirmation très vite.",
                  "I haven't confirmed your appointment yet. You'll get the confirmation e-mail very soon.",
                )}
              </p>
              <Link href={l(`/reservation/${token}`)} className="btn btn-primary mt-8">{t("Voir ma réservation", "View my booking")}</Link>
            </>
          ) : (
            <>
              <h1 className="font-display text-5xl">{t("Ce rendez-vous n'est plus actif", "This appointment is no longer active")}</h1>
              <p className="mt-4 text-soft">{t("Il est passé ou a été annulé. Tu peux réserver un nouveau créneau quand tu veux 🤍", "It has passed or was cancelled. You can book a new slot anytime 🤍")}</p>
              <Link href={l("/reserver")} className="btn btn-primary mt-8">{t("Réserver", "Book")}</Link>
            </>
          )}
        </>
      )}
    </div>
  );
}
