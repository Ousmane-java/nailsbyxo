import { db } from "@/lib/db";
import { checkPromo, promoErrorText } from "@/lib/promo";
import { promoText } from "@/lib/booking-rules";
import { euros } from "@/lib/money";
import { getClient } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/promo { code, serviceId, optionIds, email, lang } -> réduction du code, ou raison du refus.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const lang = body.lang === "en" ? "en" : "fr";
  const service = await db.service.findUnique({ where: { id: String(body.serviceId ?? "") }, include: { options: true } });
  if (!service?.active) return Response.json({ ok: false, error: lang === "en" ? "Choose a service first." : "Choisis d'abord ta prestation." });
  const ids: string[] = Array.isArray(body.optionIds) ? body.optionIds.map(String) : [];
  const subtotal = service.priceCents + service.options.filter((o) => o.active && ids.includes(o.id)).reduce((s, o) => s + o.priceCents, 0);
  const session = await getClient();
  const r = await checkPromo(String(body.code ?? ""), { subtotal, email: session?.email || String(body.email ?? "") || null });
  if (!r.ok) return Response.json({ ok: false, error: promoErrorText(r.reason, lang, euros(r.minTotalCents ?? 0, lang)) });
  return Response.json({
    ok: true,
    code: r.promo.code,
    cents: r.cents,
    text: promoText(r.promo, lang),
    // Pour recalculer dans la page si la cliente change d'options après avoir saisi le code
    rule: { type: r.promo.type, percent: r.promo.percent, amountCents: r.promo.amountCents, capCents: r.promo.capCents, minTotalCents: r.promo.minTotalCents },
  });
}
