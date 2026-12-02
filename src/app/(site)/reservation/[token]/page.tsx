import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { getSetting } from "@/lib/settings";
import { getClient } from "@/lib/session";
import { addDays, fmtDateTime, parisParts } from "@/lib/time";
import Cherry from "@/components/site/Cherry";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { cancelByClient } from "./actions";
import { discountText } from "@/lib/booking-rules";

export async function generateMetadata() {
  return { title: tr(await getLang())("Mon rendez-vous", "My appointment") };
}

export default async function ReservationPage({ params, searchParams }: PageProps<"/reservation/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const b = await db.booking.findUnique({ where: { token }, include: { service: true, client: true } });
  if (!b) notFound();
  const [site, session, lang] = await Promise.all([getSetting("site"), getClient(), getLang()]);
  const t = tr(lang);
  const l = (p: string) => lp(lang, p);
  const eur = (c: number) => euros(c, lang);
  const STATUS: Record<string, string> = {
    PENDING_PAYMENT: t("En attente de paiement", "Awaiting payment"),
    AWAITING: t("En attente de confirmation", "Awaiting confirmation"),
    CONFIRMED: t("Confirmé", "Confirmed"),
    COMPLETED: t("Terminé", "Completed"),
    CANCELLED: t("Annulé", "Cancelled"),
    NO_SHOW: t("Absente", "Missed"),
  };
  const options = JSON.parse(b.optionsJson) as { name: string; nameEn?: string; priceCents: number }[];
  const rest = b.totalCents - b.paidOnlineCents;
  const upcoming = b.startsAt > new Date();
  const showConfirm = b.status === "CONFIRMED" && upcoming && !b.clientConfirmedAt;
  const nextDate = b.service.rebookDays ? addDays(parisParts(b.startsAt).date, b.service.rebookDays) : null;
  const serviceName = pickEn(lang, b.service.name, b.service.nameEn);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-32 sm:pt-40">
      {sp.merci && ["AWAITING", "CONFIRMED"].includes(b.status) && (
        <div data-reveal="blur" className="mb-10 text-center">
          <Cherry className="floaty mx-auto h-16 w-16" />
          <h1 className="mt-4 font-display text-5xl sm:text-6xl">
            {b.status === "AWAITING" ? t("Réservation reçue", "Booking received") : t("C'est confirmé", "It's confirmed")}
          </h1>
          <div className="font-signature text-5xl text-bordeaux">{t("merci", "thank you")} {b.client.firstName}</div>
          <p className="mx-auto mt-4 max-w-md text-soft">
            {b.status === "AWAITING"
              ? t(
                  `Ta réservation est prise en compte et ton acompte est reçu. Je te confirme ton rendez-vous très vite par e-mail (${b.client.email}), avec l'adresse exacte.`,
                  `Your booking is in and your deposit has been received. I'll confirm your appointment very soon by e-mail (${b.client.email}), with the exact address.`,
                )
              : t(`L'e-mail de confirmation vient de partir à ${b.client.email}.`, `The confirmation e-mail has just been sent to ${b.client.email}.`)}
          </p>
        </div>
      )}

      <div data-reveal="up" className="card overflow-hidden">
        <div className="flex items-center justify-between gap-4 bg-bordeaux px-8 py-6 text-ivory">
          <div>
            <div className="eyebrow text-blush">{t("Mon rendez-vous", "My appointment")}</div>
            <div className="mt-1 font-display text-3xl">{serviceName}</div>
          </div>
          <span className="rounded-full bg-ivory/15 px-4 py-1.5 text-xs uppercase tracking-[0.14em]">{STATUS[b.status]}</span>
        </div>
        <div className="grid gap-6 px-8 py-7 sm:grid-cols-2">
          <div>
            <div className="label">{t("Quand", "When")}</div>
            <div className="font-display text-2xl first-letter:uppercase">{fmtDateTime(b.startsAt, lang)}</div>
            {options.length > 0 && (
              <div className="mt-2 text-sm text-soft">
                {t("Options", "Extras")} : {options.map((o) => pickEn(lang, o.name, o.nameEn)).join(", ")}
              </div>
            )}
          </div>
          <div>
            <div className="label">{t("Où", "Where")}</div>
            <div className="font-display text-2xl">
              {b.status === "CONFIRMED" && site.privateAddress ? site.privateAddress : pickEn(lang, site.areaLabel, site.areaLabelEn)}
            </div>
            {b.status === "CONFIRMED" && site.accessInfo && <div className="mt-2 text-sm text-soft">{pickEn(lang, site.accessInfo, site.accessInfoEn)}</div>}
          </div>
          <div className="sm:col-span-2 space-y-1 border-t border-line pt-5 text-sm">
            {b.discountCents > 0 && <div className="text-cherry">{b.promoCodeId ? "🎟️" : "🍒"} {discountText(b, lang)}{t(" : ", ": ")}-{eur(b.discountCents)}</div>}
            <div>Total : <strong className="font-medium">{eur(b.totalCents)}</strong></div>
            <div>{t("Réglé en ligne", "Paid online")} : {eur(b.paidOnlineCents)}</div>
            {["AWAITING", "CONFIRMED"].includes(b.status) && (
              <div>{t("Reste à régler sur place", "Left to pay at the studio")} : <strong className="font-medium text-bordeaux">{eur(rest)}</strong></div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-line px-8 py-6">
          {b.status === "PENDING_PAYMENT" && (
            <Link href={l(`/reservation/${token}/paiement`)} className="btn btn-primary">{t("Finaliser le paiement", "Complete payment")}</Link>
          )}
          {showConfirm && (
            <Link href={l(`/reservation/${token}/confirmer`)} className="btn btn-primary">{t("Je confirme ma venue", "I confirm I'm coming")}</Link>
          )}
          {b.status === "CONFIRMED" && b.clientConfirmedAt && upcoming && (
            <span className="btn bg-blush text-bordeaux">✓ {t("Venue confirmée", "Attendance confirmed")}</span>
          )}
          {b.status === "CONFIRMED" && upcoming && (
            <a href={`/api/ics/${token}`} className="btn btn-ghost">{t("Ajouter à mon calendrier", "Add to my calendar")}</a>
          )}
        </div>
      </div>

      {b.status === "CONFIRMED" && nextDate && (
        <div data-reveal="up" className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[2rem] bg-blush p-7 sm:flex-row sm:items-center">
          <div>
            <div className="font-display text-2xl text-bordeaux">{t("Et ta prochaine pose ?", "And your next set?")}</div>
            <p className="mt-1 text-sm text-ink/70">
              {t(
                `L'idéal : environ ${Math.round(b.service.rebookDays / 7)} semaines après. Réserve-la dès maintenant.`,
                `Ideally about ${Math.round(b.service.rebookDays / 7)} weeks later. Book it now.`,
              )}
            </p>
          </div>
          <Link href={l(`/reserver?prestation=${b.serviceId}&date=${nextDate}`)} className="btn btn-primary shrink-0">{t("Réserver la suivante", "Book the next one")}</Link>
        </div>
      )}

      {!b.client.passwordHash && !session && b.status !== "CANCELLED" && (
        <div data-reveal="up" className="mt-6 rounded-[2rem] border border-line bg-ivory p-7">
          <div className="font-display text-2xl">{t("Crée ton espace XO en un clic", "Create your XO account in one click")}</div>
          <p className="mt-1 text-sm text-soft">
            {t(
              "Carte fidélité, cadeau d'anniversaire, parrainage et tous tes rendez-vous au même endroit.",
              "Loyalty card, birthday gift, referrals and all your appointments in one place.",
            )}
          </p>
          <Link href={l(`/compte?email=${encodeURIComponent(b.client.email)}#inscription`)} className="btn btn-ghost mt-4">{t("Créer mon espace", "Create my account")}</Link>
        </div>
      )}

      {["AWAITING", "CONFIRMED"].includes(b.status) && upcoming && (
        <details className="mt-10 text-sm text-soft">
          <summary className="cursor-pointer underline underline-offset-4">{t("Annuler mon rendez-vous", "Cancel my appointment")}</summary>
          <p className="mt-3">{t("L'acompte n'est pas remboursable, sauf en cas d'annulation de ma part.", "The deposit is non-refundable, unless I cancel.")}</p>
          <form action={cancelByClient.bind(null, token)} className="mt-3">
            <button className="btn btn-ghost btn-sm">{t("Oui, j'annule", "Yes, cancel")}</button>
          </form>
        </details>
      )}
    </div>
  );
}
