import { db } from "@/lib/db";
import { checkPromo, promoErrorText } from "@/lib/promo";
import { checkReferral, referralErrorText } from "@/lib/referral";
import { promoText } from "@/lib/booking-rules";
import { euros } from "@/lib/money";
import { getClient } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/code { code, serviceId, optionIds, email, phone, lang }
// Un seul champ côté cliente : on reconnaît un code promo (réduction immédiate) ou un code de parrainage
// (cadeau après la 1re pose). Les deux sont revérifiés au moment de réserver.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const lang = body.lang === "en" ? "en" : "fr";
  const code = String(body.code ?? "");
  const session = await getClient();
  const email = session?.email || String(body.email ?? "") || null;
  const phone = session?.phone || String(body.phone ?? "") || null;

  // 1. Code promo
  const service = await db.service.findUnique({ where: { id: String(body.serviceId ?? "") }, include: { options: true } });
  if (!service?.active) return Response.json({ ok: false, error: lang === "en" ? "Choose a service first." : "Choisis d'abord ta prestation." });
  const ids: string[] = Array.isArray(body.optionIds) ? body.optionIds.map(String) : [];
  const subtotal = service.priceCents + service.options.filter((o) => o.active && ids.includes(o.id)).reduce((s, o) => s + o.priceCents, 0);
  const promo = await checkPromo(code, { subtotal, email });
  if (promo.ok) {
    return Response.json({
      ok: true,
      kind: "promo",
      code: promo.promo.code,
      cents: promo.cents,
      text: promoText(promo.promo, lang),
      rule: { type: promo.promo.type, percent: promo.promo.percent, amountCents: promo.promo.amountCents, capCents: promo.promo.capCents, minTotalCents: promo.promo.minTotalCents },
    });
  }
  if (promo.reason !== "unknown") return Response.json({ ok: false, error: promoErrorText(promo.reason, lang, euros(promo.minTotalCents ?? 0, lang)) });

  // 2. Code de parrainage
  const ref = await checkReferral(code, { email, phone, lang });
  if (ref?.ok) return Response.json({ ok: true, kind: "referral", code: code.trim().toUpperCase(), sponsor: ref.sponsor.firstName, gift: ref.gift });
  if (ref && !ref.ok) return Response.json({ ok: false, error: referralErrorText(ref.reason, lang) });

  return Response.json({ ok: false, error: promoErrorText("unknown", lang) });
}
