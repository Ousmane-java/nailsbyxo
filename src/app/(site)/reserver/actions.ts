"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { buildQuote } from "@/lib/pricing";
import { isSlotAvailable, surchargeFor } from "@/lib/slots";
import { parisToUtc } from "@/lib/time";
import { getClient, startClientSession } from "@/lib/session";
import { activateAccount, findOrCreateClient, grantMarketing, normEmail } from "@/lib/clients";
import { getSetting } from "@/lib/settings";
import { markPaid } from "@/lib/bookingOps";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";
import { paymentUrl } from "@/lib/stripe";
import { applyReferral } from "@/lib/referral";
import { promoErrorText } from "@/lib/promo";
import { euros } from "@/lib/money";

const schema = z.object({
  serviceId: z.string().min(1),
  optionIds: z.array(z.string()).default([]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  firstName: z.string().trim().min(1, "Ton prénom est requis").max(60),
  lastName: z.string().trim().max(60).default(""),
  email: z.string().trim().email("E-mail invalide"),
  phone: z.string().trim().min(6, "Téléphone requis").max(30),
  instagram: z.string().trim().max(60).default(""),
  note: z.string().trim().max(1000).default(""),
  inspirationUrl: z.string().startsWith("/api/media/inspi/").optional().or(z.literal("")),
  paymentMode: z.enum(["DEPOSIT", "FULL"]),
  acceptRules: z.literal(true, { message: "Merci d'accepter les règles du salon" }),
  marketing: z.boolean(),
  createAccount: z.boolean(),
  password: z.string().default(""),
  referralCode: z.string().trim().max(20).default(""),
  promoCode: z.string().trim().max(40).default(""),
});

export type BookingInput = z.input<typeof schema>;

export async function createBooking(input: BookingInput): Promise<{ ok: true; token: string; payUrl: string } | { ok: false; error: string; slot?: boolean }> {
  const lang = await getLang();
  const t = tr(lang);
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const msg: Record<string, string> = {
      firstName: t("Ton prénom est requis", "Your first name is required"),
      email: t("E-mail invalide", "Invalid e-mail"),
      phone: t("Téléphone requis", "Phone number required"),
      acceptRules: t("Merci d'accepter les règles du salon", "Please accept the salon policies"),
    };
    return { ok: false, error: msg[field] ?? t("Formulaire incomplet", "Form incomplete") };
  }
  const d = parsed.data;
  if (d.createAccount && d.password.length < 8) {
    return { ok: false, error: t("Ton mot de passe doit contenir au moins 8 caractères", "Your password must be at least 8 characters") };
  }

  const settings = await getSetting("booking");
  if ((d.paymentMode === "DEPOSIT" && !settings.allowDeposit) || (d.paymentMode === "FULL" && !settings.allowFull)) {
    return { ok: false, error: t("Mode de paiement indisponible", "Payment option unavailable") };
  }

  const session = await getClient();
  let client;
  if (session) {
    client = session;
  } else {
    const existing = await db.client.findUnique({ where: { email: normEmail(d.email) } });
    if (existing?.passwordHash && d.createAccount) {
      return { ok: false, error: t("Un espace existe déjà avec cet e-mail : connecte-toi pour profiter de tes avantages.", "An account already exists with this e-mail: sign in to enjoy your perks.") };
    }
    client = await findOrCreateClient(d);
  }
  // Les e-mails partent dans la langue de la dernière réservation
  if (client.lang !== lang) client = await db.client.update({ where: { id: client.id }, data: { lang } });

  // Espace créé pendant la réservation : il est ouvert tout de suite, pour que le cadeau de bienvenue
  // s'applique dès CE rendez-vous (même s'il a lieu aujourd'hui).
  let withAccount = !!session;
  if (!session && d.createAccount && !client.passwordHash) {
    client = await activateAccount(client.id, d.password);
    await startClientSession(client.id);
    withAccount = true;
  }

  const startsAt = parisToUtc(d.date, d.time);
  const quote = await buildQuote({
    serviceId: d.serviceId,
    optionIds: d.optionIds,
    clientId: withAccount ? client.id : null,
    startsAt,
    surchargeCents: await surchargeFor(d.date, d.time),
    promoCode: d.promoCode,
    email: client.email,
  });
  // Code refusé entre la saisie et la validation (expiré, plus de places…) : on prévient au lieu de facturer plein pot.
  if (quote.promo && !quote.promo.ok) {
    return { ok: false, error: promoErrorText(quote.promo.reason, lang, euros(quote.promo.minTotalCents ?? 0, lang)) };
  }
  if (!(await isSlotAvailable(quote.durationMin, d.date, d.time))) {
    return { ok: false, slot: true, error: t("Ce créneau vient d'être pris. Choisis-en un autre 🤍", "This slot was just taken. Please pick another one 🤍") };
  }

  const booking = await db.booking.create({
    data: {
      clientId: client.id,
      serviceId: quote.service.id,
      optionsJson: JSON.stringify(quote.options),
      startsAt,
      endsAt: new Date(startsAt.getTime() + quote.durationMin * 60000),
      paymentMode: d.paymentMode,
      totalCents: quote.total,
      discountCents: quote.discount?.cents ?? 0,
      discountLabel: quote.discount?.label ?? "",
      surchargeCents: quote.surcharge,
      rewardId: quote.discount?.rewardId,
      promoCodeId: quote.discount?.promoCodeId,
      depositCents: quote.deposit,
      inspirationUrl: d.inspirationUrl || null,
      clientNote: d.note,
      rulesAcceptedAt: new Date(),
    },
  });

  // Code de parrainage saisi dans le récapitulatif : la marraine est enregistrée si la cliente vient pour la 1re fois
  if (d.referralCode) await applyReferral(client.id, d.referralCode, { email: client.email, phone: d.phone, lang }).catch(() => false);
  if (d.marketing) await grantMarketing(client.id);

  // Rien à payer (cadeau qui couvre tout) : confirmé directement.
  const due = d.paymentMode === "FULL" ? quote.total : quote.deposit;
  if (due === 0) await markPaid(booking.id, 0, "GIFT");

  // « Payer » mène directement à la page de paiement Stripe
  let payUrl = lp(lang, `/reservation/${booking.token}?merci=1`);
  if (due > 0) {
    try {
      payUrl = await paymentUrl(booking.token, lang);
    } catch (e) {
      console.error("Stripe :", e);
      payUrl = lp(lang, `/reservation/${booking.token}?erreur=paiement`);
    }
  }
  return { ok: true, token: booking.token, payUrl };
}
