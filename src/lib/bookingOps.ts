import { db } from "./db";
import { sendEmail } from "./email/send";
import { T } from "./email/templates";
import { getSetting } from "./settings";
import { onBookingCompleted } from "./loyalty";
import { reminderAt } from "./reminder";
import { pickEn } from "./i18n";
import { fillRule } from "./booking-rules";

const withRel = { client: true, service: true } as const;

/** Règles du salon (celles de l'admin), rédigées dans la langue de la cliente, pour l'e-mail de confirmation. */
async function rulesFor(lang: string | undefined) {
  const booking = await getSetting("booking");
  const l = lang === "en" ? "en" : "fr";
  return booking.rules.map((r) => `${pickEn(l, r.title, r.titleEn)} : ${fillRule(pickEn(l, r.text, r.textEn), booking, l)}`);
}

/**
 * Paiement reçu (Stripe plus tard, ou simulation en mode test).
 * La réservation passe « À confirmer » : la cliente reçoit « réservation bien reçue »,
 * l'admin est prévenue. Avec autoConfirm (RDV ajouté par l'admin), elle est confirmée tout de suite.
 */
export async function markPaid(bookingId: string, amountCents: number, paymentRef: string, opts: { autoConfirm?: boolean } = {}) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  if (!b || b.status !== "PENDING_PAYMENT") return b;
  const updated = await db.booking.update({
    where: { id: bookingId },
    data: { status: "AWAITING", paidOnlineCents: amountCents, paymentRef },
    include: withRel,
  });
  if (b.rewardId) {
    await db.reward.updateMany({ where: { id: b.rewardId, usedAt: null }, data: { usedAt: new Date(), bookingId } });
  }
  if (opts.autoConfirm) return confirmBooking(bookingId);

  await sendEmail({ kind: "RECEIVED", to: updated.client.email, ...T.bookingReceived(updated.client, updated), clientId: updated.clientId, bookingId, dedupeKey: `received:${bookingId}` });
  const site = await getSetting("site");
  if (site.adminEmail) {
    const name = `${updated.client.firstName} ${updated.client.lastName}`.trim();
    await sendEmail({ kind: "ADMIN_NEW", to: site.adminEmail, ...T.adminNewBooking(name, updated), bookingId, dedupeKey: `admin-new:${bookingId}` });
  }
  return updated;
}

/** L'admin confirme le rendez-vous : e-mail de confirmation avec l'adresse exacte et les infos utiles. */
export async function confirmBooking(bookingId: string) {
  const b = await db.booking.findUnique({ where: { id: bookingId } });
  if (!b || b.status !== "AWAITING") return null;
  const updated = await db.booking.update({
    where: { id: bookingId },
    data: { status: "CONFIRMED", confirmedAt: new Date() },
    include: withRel,
  });
  const site = await getSetting("site");
  const mail = await getSetting("email");
  const reminder = reminderAt(updated.startsAt, new Date(), mail);
  await sendEmail({
    kind: "CONFIRMATION",
    to: updated.client.email,
    ...T.bookingConfirmed(updated.client, updated, site, reminder, await rulesFor(updated.client.lang)),
    clientId: updated.clientId,
    bookingId,
    dedupeKey: `confirmation:${bookingId}`,
  });
  return updated;
}

export async function cancelBooking(bookingId: string, by: "CLIENT" | "ADMIN") {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  if (!b || ["CANCELLED", "COMPLETED"].includes(b.status)) return b;
  const wasConfirmed = ["CONFIRMED", "AWAITING"].includes(b.status);
  const updated = await db.booking.update({
    where: { id: bookingId },
    data: { status: "CANCELLED", cancelledAt: new Date(), cancelledBy: by },
    include: withRel,
  });
  // Le cadeau redevient utilisable
  if (b.rewardId) await db.reward.updateMany({ where: { id: b.rewardId }, data: { usedAt: null, bookingId: null } });
  if (wasConfirmed) {
    await sendEmail({ kind: "CANCELLED", to: b.client.email, ...T.cancelled(b.client, b, by), clientId: b.clientId, bookingId, dedupeKey: `cancelled:${bookingId}` });
  }
  return updated;
}

/** La cliente (ou l'admin) confirme la venue. L'admin reçoit un e-mail si c'est la cliente. */
export async function confirmVenue(bookingId: string, by: "CLIENT" | "ADMIN") {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  if (!b || b.status !== "CONFIRMED" || b.clientConfirmedAt) return b;
  const updated = await db.booking.update({ where: { id: bookingId }, data: { clientConfirmedAt: new Date() }, include: withRel });
  if (by === "CLIENT") {
    const site = await getSetting("site");
    if (site.adminEmail) {
      const name = `${b.client.firstName} ${b.client.lastName}`.trim();
      await sendEmail({ kind: "ADMIN_VENUE", to: site.adminEmail, ...T.adminVenueConfirmed(name, updated), bookingId, dedupeKey: `admin-venue:${bookingId}` });
    }
  }
  return updated;
}

/** E-mail « merci + avis », envoyé quand la pose est terminée. force = renvoi manuel. */
export async function sendThanks(bookingId: string, force = false) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  if (!b || b.status !== "COMPLETED") return null;
  const site = await getSetting("site");
  return sendEmail({ kind: "THANKS", to: b.client.email, ...T.thanks(b.client, site.googleReviewUrl), clientId: b.clientId, bookingId, dedupeKey: force ? undefined : `thanks:${bookingId}` });
}

/** Rappel avec le bouton « Je confirme ma venue » (automatique, ou envoyé à la main). Jamais après une venue confirmée. */
export async function sendReminder(bookingId: string) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  // Pas de rappel si la cliente a déjà confirmé sa venue (automatique comme manuel)
  if (!b || b.status !== "CONFIRMED" || b.clientConfirmedAt) return null;
  const site = await getSetting("site");
  const first = !(await db.emailLog.findUnique({ where: { dedupeKey: `reminder:${bookingId}` } }));
  return sendEmail({ kind: "REMINDER", to: b.client.email, ...T.reminder(b.client, b, site.privateAddress || site.areaLabel), clientId: b.clientId, bookingId, dedupeKey: first ? `reminder:${bookingId}` : undefined });
}

/** Renvoie l'e-mail de confirmation de réservation. */
export async function resendConfirmation(bookingId: string) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  if (!b || b.status !== "CONFIRMED") return null;
  const [site, mail] = await Promise.all([getSetting("site"), getSetting("email")]);
  return sendEmail({ kind: "CONFIRMATION", to: b.client.email, ...T.bookingConfirmed(b.client, b, site, reminderAt(b.startsAt, b.confirmedAt ?? b.createdAt, mail), await rulesFor(b.client.lang)), clientId: b.clientId, bookingId });
}

/** Pose terminée : clôture + carte fidélité + e-mail « merci + avis ». */
export async function completeBooking(bookingId: string, paidOnSiteCents: number) {
  const b = await db.booking.findUnique({ where: { id: bookingId } });
  if (!b || b.status !== "CONFIRMED") return;
  await db.booking.update({ where: { id: bookingId }, data: { status: "COMPLETED", paidOnSiteCents } });
  await onBookingCompleted(bookingId);
  if ((await getSetting("email")).thanksEnabled) await sendThanks(bookingId);
}

/** Cliente absente : statut + e-mail (l'acompte reste acquis). */
export async function markNoShow(bookingId: string) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: withRel });
  if (!b || b.status !== "CONFIRMED") return;
  await db.booking.update({ where: { id: bookingId }, data: { status: "NO_SHOW" } });
  await sendEmail({ kind: "NO_SHOW", to: b.client.email, ...T.noShow(b.client, b), clientId: b.clientId, bookingId, dedupeKey: `noshow:${bookingId}` });
}
