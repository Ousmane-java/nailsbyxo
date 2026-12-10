import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { db } from "./db";
import { markPaid } from "./bookingOps";
import { sendEmail } from "./email/send";
import { T } from "./email/templates";
import { isSlotAvailable } from "./slots";
import { parisParts } from "./time";
import { pickEn, lp, type Lang } from "./i18n";

// Paiement en ligne par Stripe Checkout (API REST officielle, sans dépendance).
// STRIPE_SECRET_KEY : clé secrète (sk_test_… en test) ; STRIPE_WEBHOOK_SECRET : signature des webhooks (whsec_…).

const API = "https://api.stripe.com/v1";
export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY;
/** Adresse du site telle que la cliente l'utilise (domaine en ligne, ou localhost:port en développement). */
export async function siteUrl() {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  } catch {
    /* hors requête (webhook, tâche planifiée) */
  }
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Paramètres imbriqués au format attendu par Stripe : line_items[0][price_data][currency]=eur */
function form(obj: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === "object" ? form(x as Record<string, unknown>, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(x))));
    else if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export class StripeError extends Error {}

async function stripe<T = Record<string, unknown>>(path: string, params?: Record<string, unknown>, opts: { method?: string; idempotencyKey?: string } = {}): Promise<T> {
  const method = opts.method ?? (params ? "POST" : "GET");
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : {}),
    },
    body: params ? form(params).toString() : undefined,
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new StripeError(json?.error?.message ?? `Stripe ${res.status}`);
  return json as T;
}

type Session = {
  id: string;
  url: string | null;
  status: "open" | "complete" | "expired";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  amount_total: number;
  payment_intent: string | null;
  metadata: Record<string, string>;
};

/** Ouvre une page de paiement Stripe pour une réservation en attente de paiement. */
export async function createCheckout(token: string, lang: Lang) {
  const b = await db.booking.findUnique({ where: { token }, include: { service: true, client: true } });
  if (!b || b.status !== "PENDING_PAYMENT") return null;
  const due = b.paymentMode === "FULL" ? b.totalCents : b.depositCents;
  const t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const when = parisParts(b.startsAt);
  const minute = Math.floor(Date.now() / 60000);
  const origin = await siteUrl();
  const session = await stripe<Session>(
    "/checkout/sessions",
    {
      mode: "payment",
      locale: lang === "en" ? "en" : "fr",
      customer_email: b.client.email,
      client_reference_id: b.id,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: due,
            product_data: {
              name: `${pickEn(lang, b.service.name, b.service.nameEn)} — ${b.paymentMode === "FULL" ? t("totalité", "full payment") : t("acompte", "deposit")}`,
              description: `${t("Rendez-vous le", "Appointment on")} ${when.date.split("-").reverse().join("/")} ${t("à", "at")} ${when.time}`,
            },
          },
        },
      ],
      metadata: { bookingId: b.id, token },
      payment_intent_data: { metadata: { bookingId: b.id }, description: `Élite Beauté Paris — ${b.service.name} (${when.date} ${when.time})` },
      success_url: `${origin}${lp(lang, `/reservation/${token}/retour`)}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${lp(lang, `/reservation/${token}`)}?annule=1`,
      expires_at: (minute + 31) * 60, // minimum imposé par Stripe : 30 min
    },
    // Double clic sur « Payer » dans la même minute : la même page de paiement, pas deux
    { idempotencyKey: `checkout-${b.id}-${minute}` },
  );
  // On garde la session pour pouvoir la fermer si la réservation expire
  await db.booking.update({ where: { id: b.id }, data: { paymentRef: session.id } });
  return session.url;
}

/**
 * Réservation non payée depuis 30 min : payée finalement chez Stripe ? -> validée (true).
 * Sinon la page de paiement encore ouverte est fermée, pour qu'aucun paiement n'arrive après (false).
 */
export async function settleCheckout(sessionId: string) {
  if (!stripeEnabled()) return false;
  const s = await stripe<Session>(`/checkout/sessions/${sessionId}`);
  if (s.payment_status === "paid") return (await confirmCheckout(sessionId)).ok;
  if (s.status === "open") await stripe(`/checkout/sessions/${sessionId}/expire`, {}).catch(() => {});
  return false;
}

/**
 * Adresse où envoyer la cliente pour payer : la page Stripe directement.
 * Sans clé Stripe (développement) : paiement simulé, puis la page « réservation reçue ».
 */
export async function paymentUrl(token: string, lang: Lang) {
  const b = await db.booking.findUnique({ where: { token } });
  if (!b) return lp(lang, "/reserver");
  if (b.status !== "PENDING_PAYMENT") return lp(lang, `/reservation/${token}`);
  if (!stripeEnabled()) {
    await markPaid(b.id, b.paymentMode === "FULL" ? b.totalCents : b.depositCents, `TEST-${Date.now()}`);
    return lp(lang, `/reservation/${token}?merci=1`);
  }
  return (await createCheckout(token, lang)) ?? lp(lang, `/reservation/${token}`);
}

/** Ferme une page de paiement encore ouverte (réservation libérée ou annulée). */
export async function expireCheckout(sessionId: string | null | undefined) {
  if (!stripeEnabled() || !sessionId?.startsWith("cs_")) return;
  try {
    const s = await stripe<Session>(`/checkout/sessions/${sessionId}`);
    if (s.status === "open") await stripe(`/checkout/sessions/${sessionId}/expire`, {});
  } catch {
    /* déjà fermée */
  }
}

/**
 * Valide une réservation payée (retour sur le site OU webhook : les deux peuvent arriver, c'est sans risque).
 * Paiement arrivé après la libération du créneau : on réactive la réservation si le créneau est encore libre,
 * sinon la cliente est remboursée automatiquement.
 */
export async function confirmCheckout(sessionId: string): Promise<{ ok: boolean; token?: string; refunded?: boolean }> {
  const s = await stripe<Session>(`/checkout/sessions/${sessionId}`);
  const bookingId = s.metadata?.bookingId;
  if (!bookingId) return { ok: false };
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { service: true } });
  if (!b) return { ok: false };
  if (s.payment_status !== "paid" || !s.payment_intent) return { ok: false, token: b.token };
  const pi = s.payment_intent;

  if (b.paymentRef === pi && b.status !== "PENDING_PAYMENT") return { ok: true, token: b.token }; // déjà traité

  if (b.status === "PENDING_PAYMENT") {
    await markPaid(b.id, s.amount_total, pi);
    return { ok: true, token: b.token };
  }

  if (b.status === "CANCELLED" && b.cancelledBy === "SYSTEM") {
    const p = parisParts(b.startsAt);
    const duration = Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60000);
    if (await isSlotAvailable(duration, p.date, p.time)) {
      await db.booking.update({ where: { id: b.id }, data: { status: "PENDING_PAYMENT", cancelledAt: null, cancelledBy: null } });
      await markPaid(b.id, s.amount_total, pi);
      return { ok: true, token: b.token };
    }
  }

  // Réservation annulée ou créneau repris entre-temps : remboursement intégral automatique
  await refundPayment(b.id, pi, s.amount_total, "Paiement reçu après la libération du créneau", "late");
  await db.booking.update({
    where: { id: b.id },
    data: { paymentRef: pi, adminNote: `${b.adminNote ? b.adminNote + "\n" : ""}Paiement de ${(s.amount_total / 100).toFixed(2)} € reçu après la libération du créneau : remboursé automatiquement.` },
  });
  return { ok: false, token: b.token, refunded: true };
}

/**
 * Rembourse tout ou partie d'un paiement Stripe et l'enregistre sur la réservation.
 * notify : envoie l'e-mail « remboursement » (pas besoin quand l'e-mail d'annulation l'annonce déjà).
 */
export async function refundPayment(bookingId: string, paymentIntent: string, amountCents: number, reason: string, notify?: "late" | "manual") {
  if (amountCents <= 0) return 0;
  const before = (await db.booking.findUnique({ where: { id: bookingId } }))?.refundedCents ?? 0;
  await stripe(
    "/refunds",
    { payment_intent: paymentIntent, amount: amountCents, metadata: { bookingId, reason } },
    { idempotencyKey: `refund-${paymentIntent}-${amountCents}-${before}` },
  );
  const b = await db.booking.update({ where: { id: bookingId }, data: { refundedCents: { increment: amountCents } }, include: { client: true, service: true } });
  if (notify) {
    await sendEmail({
      kind: "REFUND",
      to: b.client.email,
      ...T.refunded(b.client, b, amountCents, notify),
      clientId: b.clientId,
      bookingId,
      dedupeKey: `refund:${paymentIntent}:${before}`,
    });
  }
  return amountCents;
}

/** Vérifie la signature d'un webhook Stripe (en-tête Stripe-Signature) et renvoie l'événement. */
export function verifyWebhook(rawBody: string, header: string | null, secret: string, toleranceSec = 300) {
  if (!header) throw new StripeError("Signature absente");
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]).filter(([k]) => k === "t"));
  const t = parts.t;
  const signatures = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !signatures.length) throw new StripeError("Signature invalide");
  if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) throw new StripeError("Signature trop ancienne");
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const ok = signatures.some((sig) => sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected)));
  if (!ok) throw new StripeError("Signature invalide");
  return JSON.parse(rawBody) as { type: string; data: { object: { id: string } } };
}
