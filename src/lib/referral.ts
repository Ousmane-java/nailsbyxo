import "server-only";
import { db } from "./db";
import { getSetting } from "./settings";
import { giftActive, giftPhrase } from "./booking-rules";
import { normEmail, normPhone } from "./clients";

// Code de parrainage saisi à la réservation : il ne donne pas de réduction tout de suite.
// À la 1re pose terminée, la filleule et la marraine reçoivent chacune le cadeau « parrainage » (Fidélité).

export type ReferralError = "off" | "self" | "already" | "notFirst";

/** Ce que les visites passées excluent : une filleule doit venir pour la première fois. */
const VISITED = ["AWAITING", "CONFIRMED", "COMPLETED", "NO_SHOW"];

/**
 * Le code est-il un code de parrainage, et cette cliente peut-elle l'utiliser ?
 * null = ce n'est pas un code de parrainage (à essayer comme code promo).
 */
export async function checkReferral(rawCode: string, who: { email?: string | null; phone?: string | null; lang: "fr" | "en" }) {
  const code = rawCode.trim().toUpperCase().replace(/\s+/g, "");
  if (!code) return null;
  const sponsor = await db.client.findUnique({ where: { referralCode: code }, select: { id: true, firstName: true, email: true } });
  if (!sponsor) return null;

  const loyalty = await getSetting("loyalty");
  if (!giftActive(loyalty.referral)) return { ok: false as const, reason: "off" as ReferralError };

  const email = who.email ? normEmail(who.email) : "";
  if (email && email === sponsor.email) return { ok: false as const, reason: "self" as ReferralError };
  const me = email ? await db.client.findUnique({ where: { email }, select: { id: true, referredById: true } }) : null;
  if (me?.referredById && me.referredById !== sponsor.id) return { ok: false as const, reason: "already" as ReferralError };
  if (me?.referredById === sponsor.id) return { ok: true as const, sponsor, gift: giftPhrase(loyalty.referral, who.lang) }; // déjà enregistrée
  if (me && (await db.booking.count({ where: { clientId: me.id, status: { in: VISITED } } }))) return { ok: false as const, reason: "notFirst" as ReferralError };

  // Anti-triche : le téléphone d'une cliente déjà connue (ex. la marraine avec un 2e e-mail)
  const phone = normPhone(who.phone ?? "");
  if (phone) {
    const others = await db.client.findMany({ where: { phone: { not: "" }, ...(me ? { id: { not: me.id } } : {}) }, select: { phone: true } });
    if (others.some((c) => normPhone(c.phone) === phone)) return { ok: false as const, reason: "notFirst" as ReferralError };
  }
  return { ok: true as const, sponsor, gift: giftPhrase(loyalty.referral, who.lang) };
}

/** Enregistre la marraine sur la fiche de la cliente (si le parrainage est valable). */
export async function applyReferral(clientId: string, rawCode: string, who: { email: string; phone: string; lang: "fr" | "en" }) {
  const r = await checkReferral(rawCode, who);
  if (!r?.ok) return false;
  await db.client.updateMany({ where: { id: clientId, referredById: null }, data: { referredById: r.sponsor.id } });
  return true;
}

export function referralErrorText(reason: ReferralError, lang: "fr" | "en") {
  const fr: Record<ReferralError, string> = {
    off: "Le parrainage n'est pas proposé en ce moment.",
    self: "Tu ne peux pas utiliser ton propre code de parrainage 🤍",
    already: "Tu as déjà été parrainée par une autre cliente.",
    notFirst: "Le parrainage est réservé à une première visite.",
  };
  const en: Record<ReferralError, string> = {
    off: "Referrals aren't available at the moment.",
    self: "You can't use your own referral code 🤍",
    already: "You've already been referred by another client.",
    notFirst: "Referrals are for a first visit only.",
  };
  return (lang === "en" ? en : fr)[reason];
}
