import { confirmCheckout, verifyWebhook } from "@/lib/stripe";

// Webhook Stripe : valide la réservation même si la cliente ferme l'onglet avant le retour sur le site.
// Événements à cocher dans Stripe : checkout.session.completed, checkout.session.async_payment_succeeded.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook non configuré", { status: 503 });
  const raw = await req.text();
  let event;
  try {
    event = verifyWebhook(raw, req.headers.get("stripe-signature"), secret);
  } catch (e) {
    return new Response(e instanceof Error ? e.message : "Signature invalide", { status: 400 });
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    try {
      await confirmCheckout(event.data.object.id);
    } catch (e) {
      console.error("Stripe (webhook) :", e);
      return new Response("Erreur", { status: 500 }); // Stripe réessaiera
    }
  }
  return Response.json({ received: true });
}
