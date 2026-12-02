import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { fmtDateTime } from "@/lib/time";
import { getLang } from "@/lib/i18n-server";
import { LOCALE, lp, pickEn, tr } from "@/lib/i18n";
import { simulatePayment } from "../actions";
import { discountText } from "@/lib/booking-rules";

export async function generateMetadata() {
  return { title: tr(await getLang())("Paiement", "Payment") };
}

export default async function PaiementPage({ params }: PageProps<"/reservation/[token]/paiement">) {
  const { token } = await params;
  const lang = await getLang();
  const t = tr(lang);
  const b = await db.booking.findUnique({ where: { token }, include: { service: true } });
  if (!b) notFound();
  if (b.status !== "PENDING_PAYMENT") redirect(lp(lang, `/reservation/${token}`));
  const due = b.paymentMode === "FULL" ? b.totalCents : b.depositCents;
  const expiresAt = new Date(b.createdAt.getTime() + 30 * 60000);
  const pay = simulatePayment.bind(null, token);

  return (
    <div className="mx-auto max-w-lg px-4 pb-24 pt-32 sm:pt-40">
      <div className="card overflow-hidden">
        <div className="bg-bordeaux px-8 py-7 text-ivory">
          <div className="eyebrow text-blush">{t("Paiement sécurisé", "Secure payment")}</div>
          <div className="mt-2 font-display text-4xl">{euros(due, lang)}</div>
          <div className="mt-1 text-sm text-ivory/70">
            {b.paymentMode === "FULL" ? t("Totalité de ta prestation", "Full price of your service") : t("Acompte déduit du prix final", "Deposit deducted from the final price")}
          </div>
        </div>
        <div className="space-y-2 px-8 py-6 text-sm">
          <div className="font-display text-2xl">{pickEn(lang, b.service.name, b.service.nameEn)}</div>
          <div className="text-soft first-letter:uppercase">{fmtDateTime(b.startsAt, lang)}</div>
          {b.discountCents > 0 && <div className="text-cherry">{b.promoCodeId ? "🎟️" : "🍒"} {discountText(b, lang)} (-{euros(b.discountCents, lang)})</div>}
          <div className="pt-2 text-soft">
            {t("Créneau réservé pour toi jusqu'à", "Slot held for you until")}{" "}
            {expiresAt.toLocaleTimeString(LOCALE[lang], { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}.
          </div>
        </div>
        <form action={pay} className="px-8 pb-8">
          <div className="mb-4 rounded-2xl border border-dashed border-gold/60 bg-cream px-4 py-3 text-xs text-soft">
            <strong className="font-medium text-ink">{t("Mode test", "Test mode")}</strong> —{" "}
            {t("Stripe n'est pas encore branché. Ce bouton simule un paiement réussi.", "Stripe isn't connected yet. This button simulates a successful payment.")}
          </div>
          <button className="btn btn-primary w-full py-4">{t("Payer", "Pay")} {euros(due, lang)}</button>
        </form>
      </div>
    </div>
  );
}
