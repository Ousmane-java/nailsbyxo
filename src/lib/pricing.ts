import { db } from "./db";
import { depositFor, getSetting } from "./settings";
import { rewardValue } from "./booking-rules";
import { checkPromo, type PromoCheck } from "./promo";
import { addDays, parisParts, parisToUtc } from "./time";

export type ChosenOption = { id: string; name: string; nameEn?: string; priceCents: number; extraMinutes: number };

export async function buildQuote(params: {
  serviceId: string;
  optionIds: string[];
  clientId?: string | null; // seulement pour les clientes avec compte
  startsAt?: Date;
  surchargeCents?: number; // majoration soirée
  promoCode?: string; // code promo saisi par la cliente
  email?: string | null; // pour les règles du code (une fois par cliente…)
}) {
  const service = await db.service.findUnique({
    where: { id: params.serviceId },
    include: { options: true },
  });
  if (!service || !service.active) throw new Error("Prestation introuvable");
  const options: ChosenOption[] = service.options
    .filter((o) => o.active && params.optionIds.includes(o.id))
    .map((o) => ({ id: o.id, name: o.name, nameEn: o.nameEn, priceCents: o.priceCents, extraMinutes: o.extraMinutes }));

  const subtotal = service.priceCents + options.reduce((s, o) => s + o.priceCents, 0);
  const durationMin = service.durationMin + options.reduce((s, o) => s + o.extraMinutes, 0);

  // Meilleure récompense utilisable (une seule par rendez-vous)
  let reward: { id: string; label: string; cents: number } | null = null;
  if (params.clientId) {
    // Valable au JOUR du rendez-vous (heure de Paris) : un cadeau créé aujourd'hui sert dès aujourd'hui,
    // et un cadeau qui expire aujourd'hui sert encore pour un rendez-vous plus tard dans la journée.
    const day = parisParts(params.startsAt ?? new Date()).date;
    const dayStart = parisToUtc(day, "00:00");
    const dayEnd = parisToUtc(addDays(day, 1), "00:00");
    const rewards = await db.reward.findMany({
      where: {
        clientId: params.clientId,
        usedAt: null,
        validFrom: { lt: dayEnd },
        validUntil: { gte: dayStart },
      },
    });
    for (const r of rewards) {
      const cents = rewardValue(subtotal, r);
      if (cents > 0 && (!reward || cents > reward.cents)) reward = { id: r.id, label: r.label, cents };
    }
  }

  // Code promo : une seule réduction par rendez-vous, la plus avantageuse (cadeau ou code).
  let promo: PromoCheck | null = null;
  if (params.promoCode?.trim()) promo = await checkPromo(params.promoCode, { subtotal, email: params.email });
  const promoWins = !!promo?.ok && promo.cents > (reward?.cents ?? 0);
  const discount =
    promo?.ok && promoWins
      ? { cents: promo.cents, label: `Code promo ${promo.promo.code}`, rewardId: null, promoCodeId: promo.promo.id }
      : reward
        ? { cents: reward.cents, label: reward.label, rewardId: reward.id, promoCodeId: null }
        : null;

  const surcharge = params.surchargeCents ?? 0;
  const total = subtotal + surcharge - (discount?.cents ?? 0);
  const deposit = depositFor(total, await getSetting("booking"));
  return { service, options, subtotal, surcharge, durationMin, reward, promo, promoWins, discount, total, deposit };
}
