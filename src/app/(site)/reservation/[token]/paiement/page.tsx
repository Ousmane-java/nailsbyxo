import { redirect } from "next/navigation";
import { getLang } from "@/lib/i18n-server";
import { lp } from "@/lib/i18n";

// Ancienne page de paiement : on passe désormais directement par Stripe.
export default async function AnciennePagePaiement({ params }: PageProps<"/reservation/[token]/paiement">) {
  const [{ token }, lang] = await Promise.all([params, getLang()]);
  redirect(lp(lang, `/reservation/${token}/payer`));
}
