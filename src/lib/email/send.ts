import { db } from "../db";

/**
 * Envoie un e-mail via Resend si RESEND_API_KEY est défini.
 * Sinon il est enregistré en "aperçu" (PREVIEW) et visible dans l'admin.
 * dedupeKey empêche d'envoyer deux fois le même e-mail automatique.
 */
export async function sendEmail(input: {
  kind: string;
  to: string;
  subject: string;
  html: string;
  clientId?: string;
  bookingId?: string;
  dedupeKey?: string;
}) {
  if (!input.to) return null;
  if (input.dedupeKey) {
    const exists = await db.emailLog.findUnique({ where: { dedupeKey: input.dedupeKey } });
    if (exists) return exists;
  }

  let status = "PREVIEW";
  let error: string | null = null;
  const key = process.env.RESEND_API_KEY;
  if (key) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM ?? "Élite Beauté Paris <onboarding@resend.dev>",
          to: [input.to],
          subject: input.subject,
          html: input.html,
        }),
      });
      status = res.ok ? "SENT" : "FAILED";
      if (!res.ok) error = (await res.text()).slice(0, 500);
    } catch (e) {
      status = "FAILED";
      error = String(e).slice(0, 500);
    }
  }

  return db.emailLog.create({
    data: {
      kind: input.kind,
      to: input.to,
      subject: input.subject,
      html: input.html,
      status,
      error,
      dedupeKey: input.dedupeKey,
      clientId: input.clientId,
      bookingId: input.bookingId,
    },
  });
}
