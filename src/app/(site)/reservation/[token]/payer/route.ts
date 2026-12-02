import { paymentUrl } from "@/lib/stripe";
import { getLang } from "@/lib/i18n-server";
import { lp } from "@/lib/i18n";

// « Finaliser le paiement » : ouvre directement la page de paiement Stripe.
export async function GET(req: Request, ctx: RouteContext<"/reservation/[token]/payer">) {
  const [{ token }, lang] = await Promise.all([ctx.params, getLang()]);
  let target: string;
  try {
    target = await paymentUrl(token, lang);
  } catch (e) {
    console.error("Stripe :", e);
    target = lp(lang, `/reservation/${token}?erreur=paiement`);
  }
  return Response.redirect(new URL(target, req.url), 303);
}
