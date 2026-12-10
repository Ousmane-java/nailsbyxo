import Link from "next/link";
import { db } from "@/lib/db";
import { getClient } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import { euros } from "@/lib/money";
import { giftActive, giftPhrase, rewardLabel, rewardText } from "@/lib/booking-rules";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { loyaltyVisits } from "@/lib/loyalty";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { SITE_URL } from "@/lib/email/layout";
import { ProfileForm } from "./forms";
import AuthPanel from "./AuthPanel";
import { logout } from "./actions";

export async function generateMetadata() {
  return { title: tr(await getLang())("Mon espace", "My account") };
}

export default async function ComptePage({ searchParams }: PageProps<"/compte">) {
  const sp = await searchParams;
  const [client, loyalty, lang] = await Promise.all([getClient(), getSetting("loyalty"), getLang()]);
  const t = tr(lang);
  const l = (p: string) => lp(lang, p);
  const cap = loyalty.rewardCapCents ? ` (max ${euros(loyalty.rewardCapCents, lang)})` : "";

  if (!client) {
    const perks = [
      loyalty.enabled && {
        icon: "♥",
        title: t("Carte fidélité", "Loyalty card"),
        text: t(`${loyalty.visitsForReward} rendez-vous, puis -${loyalty.rewardPercent} % sur le suivant${cap}`, `${loyalty.visitsForReward} appointments, then ${loyalty.rewardPercent}% off the next one${cap}`),
      },
      giftActive(loyalty.welcome) && { icon: "✦", title: giftPhrase(loyalty.welcome, lang), text: t("Sur ton prochain rendez-vous, dès la création de ton espace", "On your next appointment, as soon as you create your account") },
      loyalty.birthdayEnabled && { icon: "🎂", title: t("Ton anniversaire", "Your birthday"), text: t("Une petite attention chaque année", "A little treat every year") },
      giftActive(loyalty.referral) && { icon: "🍒", title: t("Parrainage", "Referrals"), text: t(`${giftPhrase(loyalty.referral)} pour toi et ta copine`, `${giftPhrase(loyalty.referral, "en")} for you and your friend`) },
      { icon: "◷", title: t("Tout au même endroit", "All in one place"), text: t("Tes rendez-vous, tes cadeaux et ton historique", "Your appointments, gifts and history") },
    ].filter(Boolean) as { icon: string; title: string; text: string }[];
    return (
      <div>
        <AuthPanel
          perks={perks}
          visits={loyalty.visitsForReward || 5}
          percent={loyalty.rewardPercent}
          welcome={giftActive(loyalty.welcome) ? giftPhrase(loyalty.welcome, lang) : ""}
          email={typeof sp.email === "string" ? sp.email : undefined}
          referral={typeof sp.parrain === "string" ? sp.parrain : undefined}
          startOnRegister={typeof sp.email === "string" || typeof sp.parrain === "string"}
        />
      </div>
    );
  }

  const [bookings, rewards, completed] = await Promise.all([
    db.booking.findMany({
      where: { clientId: client.id, status: { not: "PENDING_PAYMENT" } },
      include: { service: true },
      orderBy: { startsAt: "desc" },
      take: 30,
    }),
    db.reward.findMany({ where: { clientId: client.id, usedAt: null, validUntil: { gte: new Date() } }, orderBy: { validUntil: "asc" } }),
    loyaltyVisits(client.id),
  ]);
  const now = new Date();
  const isUpcoming = (b: { startsAt: Date; status: string }) => b.startsAt > now && ["AWAITING", "CONFIRMED"].includes(b.status);
  const upcoming = bookings.filter(isUpcoming).reverse();
  const past = bookings.filter((b) => !isUpcoming(b));
  const n = loyalty.visitsForReward;
  const stamps = n ? completed % n : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-32 sm:px-8 sm:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow text-cherry">{t("Mon espace Élite", "My Élite account")}</div>
          <h1 className="mt-3 font-display text-5xl sm:text-6xl">
            {t("Coucou", "Hi")} <span className="font-signature text-bordeaux">{client.firstName}</span>
          </h1>
        </div>
        <div className="flex gap-3">
          <Link href={l("/reserver")} className="btn btn-primary">{t("Réserver", "Book")}</Link>
          <form action={logout}><button className="btn btn-ghost">{t("Déconnexion", "Sign out")}</button></form>
        </div>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {/* Fidélité */}
        {loyalty.enabled && n > 0 && (
          <div data-reveal="up" className="relative overflow-hidden rounded-[2rem] bg-bordeaux p-8 text-ivory lg:col-span-2">
            <div className="eyebrow text-blush">{t("Carte fidélité", "Loyalty card")}</div>
            <div className="mt-2 font-display text-3xl">
              {stamps === 0 && completed > 0
                ? t("Ta récompense t'attend 🍒", "Your reward is waiting 🍒")
                : t(
                    `Encore ${n - stamps} visite${n - stamps > 1 ? "s" : ""} avant -${loyalty.rewardPercent} %`,
                    `${n - stamps} more visit${n - stamps > 1 ? "s" : ""} until ${loyalty.rewardPercent}% off`,
                  )}
            </div>
            <div className="mt-6 flex gap-3">
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className={`flex h-12 w-12 items-center justify-center rounded-full border text-lg ${i < stamps ? "border-blush bg-blush text-bordeaux" : "border-ivory/30 text-ivory/30"}`}>
                  {i < stamps ? "♥" : i + 1}
                </div>
              ))}
              <div className="flex h-12 items-center rounded-full border border-dashed border-blush px-4 text-sm text-blush">-{loyalty.rewardPercent}{t(" %", "%")}</div>
            </div>
          </div>
        )}

        {/* Parrainage */}
        <div data-reveal="up" data-delay="0.1" className="card p-8">
          <div className="eyebrow text-cherry">{t("Parrainage", "Referrals")}</div>
          <div className="mt-2 font-display text-4xl tracking-wider text-bordeaux">{client.referralCode}</div>
          <p className="mt-3 text-sm text-soft">
            {giftActive(loyalty.referral)
              ? t(
                  `Partage ton code : ${giftPhrase(loyalty.referral)} pour toi et ta copine après sa première visite.`,
                  `Share your code: ${giftPhrase(loyalty.referral, "en")} for you and your friend after her first visit.`,
                )
              : t("Partage ton code : un cadeau pour toi et ta copine après sa première visite.", "Share your code: a gift for you and your friend after her first visit.")}
          </p>
          <p className="mt-3 break-all text-xs text-soft">{SITE_URL}{l("/compte")}?parrain={client.referralCode}</p>
        </div>
      </div>

      {rewards.length > 0 && (
        <section className="mt-10">
          <h2 className="eyebrow mb-4 text-cherry">{t("Mes cadeaux", "My gifts")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rewards.map((r) => (
              <div key={r.id} className="rounded-3xl bg-blush p-6">
                <div className="font-display text-2xl text-bordeaux">{rewardText(r, lang)}</div>
                <div className="mt-1 text-sm">{rewardLabel(r, lang)}</div>
                <div className="mt-2 text-xs text-soft">
                  {r.validFrom > now ? `${t("Dès le", "From")} ${fmtDate(r.validFrom, { day: "numeric", month: "long" }, lang)} · ` : ""}
                  {t("Jusqu'au", "Until")} {fmtDate(r.validUntil, { day: "numeric", month: "long" }, lang)} · {t("appliqué automatiquement", "applied automatically")}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="eyebrow mb-4 text-cherry">{t("Mes rendez-vous", "My appointments")}</h2>
          <div className="card divide-y divide-line">
            {upcoming.length === 0 && past.length === 0 && <p className="p-6 text-sm text-soft">{t("Aucun rendez-vous pour le moment.", "No appointments yet.")}</p>}
            {[...upcoming, ...past].map((b) => (
              <Link key={b.id} href={l(`/reservation/${b.token}`)} className="flex items-center justify-between gap-4 p-5 transition-colors hover:bg-cream">
                <div>
                  <div className="font-display text-xl">{pickEn(lang, b.service.name, b.service.nameEn)}</div>
                  <div className="text-sm text-soft first-letter:uppercase">{fmtDateTime(b.startsAt, lang)}</div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs ${b.status === "CONFIRMED" ? "bg-bordeaux text-ivory" : "bg-cream text-soft"}`}>
                  {t<Record<string, string>>(
                    { AWAITING: "En attente de confirmation", CONFIRMED: "Confirmé", COMPLETED: "Terminé", CANCELLED: "Annulé", NO_SHOW: "Absente" },
                    { AWAITING: "Awaiting confirmation", CONFIRMED: "Confirmed", COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "Missed" },
                  )[b.status] ?? b.status}
                </span>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h2 className="eyebrow mb-4 text-cherry">{t("Mon profil", "My profile")}</h2>
          <div className="card p-7">
            <ProfileForm p={client} />
          </div>
        </div>
      </section>
    </div>
  );
}
