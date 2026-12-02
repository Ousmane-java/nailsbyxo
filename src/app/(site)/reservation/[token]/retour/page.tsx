import { redirect } from "next/navigation";
import { confirmCheckout } from "@/lib/stripe";
import { getLang } from "@/lib/i18n-server";
import { lp } from "@/lib/i18n";

// Retour de la page de paiement Stripe : on vérifie le paiement auprès de Stripe (sans attendre le webhook).
export default async function RetourPaiement({ params, searchParams }: PageProps<"/reservation/[token]/retour">) {
  const [{ token }, sp, lang] = await Promise.all([params, searchParams, getLang()]);
  const sessionId = typeof sp.session_id === "string" ? sp.session_id : "";
  if (!sessionId.startsWith("cs_")) redirect(lp(lang, `/reservation/${token}`));
  let result: Awaited<ReturnType<typeof confirmCheckout>> = { ok: false };
  try {
    result = await confirmCheckout(sessionId);
  } catch (e) {
    console.error("Stripe (retour) :", e);
  }
  if (result.token && result.token !== token) redirect(lp(lang, "/reserver"));
  if (result.ok) redirect(lp(lang, `/reservation/${token}?merci=1`));
  if (result.refunded) redirect(lp(lang, `/reservation/${token}?rembourse=1`));
  // Paiement pas encore confirmé par la banque : la page de la réservation se mettra à jour avec le webhook
  redirect(lp(lang, `/reservation/${token}?attente=1`));
}
