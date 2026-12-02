import { db } from "./db";
import { getSetting } from "./settings";
import { giftActive, giftToReward } from "./booking-rules";

const DAY = 86400000;
const YEAR = 365 * DAY;

/**
 * Visites qui comptent pour la carte fidélité : poses terminées APRÈS la création de l'espace.
 * (Les visites faites sans compte ne comptent pas.)
 */
export async function loyaltyVisits(clientId: string) {
  const client = await db.client.findUnique({ where: { id: clientId }, select: { accountCreatedAt: true } });
  if (!client?.accountCreatedAt) return 0;
  return db.booking.count({ where: { clientId, status: "COMPLETED", createdAt: { gte: client.accountCreatedAt } } });
}

/** Appelé quand l'admin marque une pose comme terminée. */
export async function onBookingCompleted(bookingId: string) {
  const booking = await db.booking.findUnique({ where: { id: bookingId }, include: { client: true } });
  if (!booking) return;
  const client = booking.client;
  const loyalty = await getSetting("loyalty");
  const now = new Date();

  // Carte fidélité : toutes les N visites (avec espace), -X % plafonné sur la suivante
  const counted = client.accountCreatedAt && booking.createdAt >= client.accountCreatedAt;
  if (loyalty.enabled && counted && loyalty.visitsForReward > 0) {
    const visits = await loyaltyVisits(client.id);
    if (visits > 0 && visits % loyalty.visitsForReward === 0) {
      await db.reward.create({
        data: {
          clientId: client.id,
          kind: "LOYALTY",
          label: "Carte fidélité",
          percent: loyalty.rewardPercent,
          capCents: loyalty.rewardCapCents,
          validFrom: now,
          validUntil: new Date(now.getTime() + YEAR),
        },
      });
    }
  }

  // Parrainage : à la 1re visite terminée de la filleule, la filleule (une seule fois)
  // et la marraine (à chaque nouvelle filleule, sans plafond) reçoivent un cadeau.
  const completed = await db.booking.count({ where: { clientId: client.id, status: "COMPLETED" } });
  if (completed === 1 && client.referredById && giftActive(loyalty.referral)) {
    const until = new Date(now.getTime() + loyalty.referral.days * DAY);
    const data = (clientId: string, label: string) => ({
      clientId,
      kind: "REFERRAL",
      label,
      ...giftToReward(loyalty.referral),
      validFrom: now,
      validUntil: until,
    });
    await db.reward.createMany({
      data: [data(client.id, "Cadeau parrainage"), data(client.referredById, `Merci d'avoir parrainé ${client.firstName}`)],
    });
  }
}

export async function createWelcomeReward(clientId: string) {
  const loyalty = await getSetting("loyalty");
  if (!giftActive(loyalty.welcome)) return;
  const exists = await db.reward.findFirst({ where: { clientId, kind: "WELCOME" } });
  if (exists) return;
  const now = new Date();
  await db.reward.create({
    data: {
      clientId,
      kind: "WELCOME",
      label: "Cadeau de bienvenue",
      ...giftToReward(loyalty.welcome),
      validFrom: now,
      validUntil: new Date(now.getTime() + loyalty.welcome.days * DAY),
    },
  });
}

export function makeReferralCode(firstName: string) {
  const base = firstName.normalize("NFD").replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 6) || "XO";
  return `${base}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}
