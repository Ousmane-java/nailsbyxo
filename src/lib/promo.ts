import "server-only";
import type { PromoCode } from "@prisma/client";
import { db } from "./db";
import { normEmail } from "./clients";
import { promoValue } from "./booking-rules";
import { parisParts } from "./time";

// Codes promo : vérifiés ici, côté serveur, à la saisie ET au moment de réserver.

const HOLD_MIN = 30; // une réservation en attente de paiement « tient » son code 30 min (comme son créneau)

export const normCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

/** Réservations qui comptent comme une utilisation du code (payées, ou en cours de paiement). */
const usedWhere = () => ({
  OR: [
    { status: { in: ["AWAITING", "CONFIRMED", "COMPLETED"] } },
    { status: "PENDING_PAYMENT", createdAt: { gt: new Date(Date.now() - HOLD_MIN * 60000) } },
  ],
});

export async function promoUses(promoCodeId: string) {
  return db.booking.count({ where: { promoCodeId, ...usedWhere() } });
}

export type PromoError = "unknown" | "inactive" | "notYet" | "expired" | "exhausted" | "used" | "newOnly" | "minTotal";

export type PromoCheck =
  | { ok: true; promo: PromoCode; cents: number }
  | { ok: false; reason: PromoError; minTotalCents?: number };

/**
 * Le code est-il valable pour ce montant (prestation + options, hors majoration) ?
 * `email` sert aux règles « une fois par cliente » et « nouvelles clientes ».
 */
export async function checkPromo(rawCode: string, p: { subtotal: number; email?: string | null; excludeBookingId?: string }): Promise<PromoCheck> {
  const code = normCode(rawCode);
  if (!code) return { ok: false, reason: "unknown" };
  const promo = await db.promoCode.findUnique({ where: { code } });
  if (!promo) return { ok: false, reason: "unknown" };
  if (!promo.active) return { ok: false, reason: "inactive" };

  const today = parisParts(new Date()).date;
  if (promo.startsAt && today < parisParts(promo.startsAt).date) return { ok: false, reason: "notYet" };
  if (promo.endsAt && today > parisParts(promo.endsAt).date) return { ok: false, reason: "expired" };
  if (promo.maxUses > 0 && (await promoUses(promo.id)) >= promo.maxUses) return { ok: false, reason: "exhausted" };
  if (p.subtotal < promo.minTotalCents) return { ok: false, reason: "minTotal", minTotalCents: promo.minTotalCents };

  const email = p.email ? normEmail(p.email) : "";
  if (email && (promo.onePerClient || promo.newClientsOnly)) {
    const client = await db.client.findUnique({ where: { email } });
    if (client) {
      const not = p.excludeBookingId ? { id: { not: p.excludeBookingId } } : {};
      if (promo.onePerClient && (await db.booking.count({ where: { clientId: client.id, promoCodeId: promo.id, ...not, ...usedWhere() } }))) {
        return { ok: false, reason: "used" };
      }
      if (promo.newClientsOnly && (await db.booking.count({ where: { clientId: client.id, ...not, ...usedWhere() } }))) {
        return { ok: false, reason: "newOnly" };
      }
    }
  }

  const cents = promoValue(p.subtotal, promo);
  return cents > 0 ? { ok: true, promo, cents } : { ok: false, reason: "minTotal", minTotalCents: promo.minTotalCents };
}

/** Message pour la cliente quand un code est refusé. */
export function promoErrorText(reason: PromoError, lang: "fr" | "en", minTotal = "") {
  const fr: Record<PromoError, string> = {
    unknown: "Ce code n'existe pas. Vérifie l'orthographe 🤍",
    inactive: "Ce code n'est plus actif.",
    notYet: "Ce code n'est pas encore valable.",
    expired: "Ce code a expiré.",
    exhausted: "Ce code a déjà été utilisé le nombre de fois prévu.",
    used: "Tu as déjà utilisé ce code.",
    newOnly: "Ce code est réservé à une première visite.",
    minTotal: `Ce code est valable à partir de ${minTotal}.`,
  };
  const en: Record<PromoError, string> = {
    unknown: "This code doesn't exist. Please check the spelling 🤍",
    inactive: "This code is no longer active.",
    notYet: "This code isn't valid yet.",
    expired: "This code has expired.",
    exhausted: "This code has reached its usage limit.",
    used: "You've already used this code.",
    newOnly: "This code is for a first visit only.",
    minTotal: `This code is valid from ${minTotal}.`,
  };
  return (lang === "en" ? en : fr)[reason];
}
