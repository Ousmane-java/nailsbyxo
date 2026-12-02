"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { cancelBooking, confirmVenue as confirmVenueOp, markPaid } from "@/lib/bookingOps";
import { getLang } from "@/lib/i18n-server";
import { lp } from "@/lib/i18n";

// Paiement simulé (mode test). Avec Stripe : redirection vers Stripe Checkout,
// puis le webhook appelle markPaid() — le reste du parcours ne change pas.
export async function simulatePayment(token: string) {
  const lang = await getLang();
  const b = await db.booking.findUnique({ where: { token } });
  if (!b) redirect(lp(lang, "/reserver"));
  if (b.status === "PENDING_PAYMENT") {
    const due = b.paymentMode === "FULL" ? b.totalCents : b.depositCents;
    await markPaid(b.id, due, `TEST-${Date.now()}`);
  }
  redirect(lp(lang, `/reservation/${token}?merci=1`));
}

export async function confirmVenue(token: string) {
  const b = await db.booking.findUnique({ where: { token } });
  if (b && b.startsAt > new Date()) await confirmVenueOp(b.id, "CLIENT");
  revalidatePath(`/reservation/${token}`);
}

export async function cancelByClient(token: string) {
  const b = await db.booking.findUnique({ where: { token } });
  if (b && b.startsAt > new Date()) await cancelBooking(b.id, "CLIENT");
  revalidatePath(`/reservation/${token}`);
}
