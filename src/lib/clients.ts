import bcrypt from "bcryptjs";
import { db } from "./db";
import { makeReferralCode, createWelcomeReward } from "./loyalty";
import { sendEmail } from "./email/send";
import { T } from "./email/templates";
import { getSetting } from "./settings";
import { giftActive, giftPhrase } from "./booking-rules";

/** Les 9 derniers chiffres : 06 12 34 56 78, +33 6 12 34 56 78 et 0612345678 sont identiques. */
export function normPhone(p: string) {
  return p.replace(/\D/g, "").slice(-9);
}

export function normEmail(e: string) {
  return e.trim().toLowerCase();
}

/** Trouve ou crée la fiche cliente (avec ou sans compte). */
export async function findOrCreateClient(data: {
  email: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  instagram?: string;
  referralCode?: string;
}) {
  const email = normEmail(data.email);
  const existing = await db.client.findUnique({ where: { email } });
  if (existing) {
    // Une cliente sans compte peut mettre à jour ses coordonnées en réservant.
    if (!existing.passwordHash) {
      return db.client.update({
        where: { id: existing.id },
        data: {
          firstName: data.firstName || existing.firstName,
          lastName: data.lastName || existing.lastName,
          phone: data.phone || existing.phone,
          instagram: data.instagram || existing.instagram,
        },
      });
    }
    return existing;
  }
  let referredById: string | undefined;
  if (data.referralCode) {
    const sponsor = await db.client.findUnique({ where: { referralCode: data.referralCode.trim().toUpperCase() } });
    // Anti-triche : pas de parrainage si le téléphone est déjà connu (ex. la marraine avec un 2e e-mail)
    const phone = normPhone(data.phone ?? "");
    const known = phone ? (await db.client.findMany({ where: { phone: { not: "" } }, select: { phone: true } })).some((c) => normPhone(c.phone) === phone) : false;
    if (sponsor && !known) referredById = sponsor.id;
  }
  return db.client.create({
    data: {
      email,
      firstName: data.firstName,
      lastName: data.lastName ?? "",
      phone: data.phone ?? "",
      instagram: data.instagram ?? "",
      referralCode: makeReferralCode(data.firstName),
      referredById,
    },
  });
}

/** Ajoute le consentement marketing (jamais retiré par un formulaire de réservation). */
export async function grantMarketing(clientId: string) {
  await db.client.update({
    where: { id: clientId },
    data: { marketingOptIn: true, marketingOptInAt: new Date(), marketingOptOutAt: null },
  });
}

/** Transforme une fiche en compte (mot de passe) + cadeau de bienvenue + e-mail. */
export async function activateAccount(clientId: string, password: string) {
  const client = await db.client.update({
    where: { id: clientId },
    data: { passwordHash: await bcrypt.hash(password, 10), accountCreatedAt: new Date() },
  });
  await createWelcomeReward(clientId);
  const loyalty = await getSetting("loyalty");
  const en = client.lang === "en";
  const gift = giftActive(loyalty.welcome)
    ? en
      ? `${giftPhrase(loyalty.welcome, "en")} on your next appointment`
      : `${giftPhrase(loyalty.welcome)} sur ton prochain rendez-vous`
    : "";
  await sendEmail({ kind: "WELCOME", to: client.email, ...T.welcome(client, gift), clientId, dedupeKey: `welcome:${clientId}` });
  return client;
}
