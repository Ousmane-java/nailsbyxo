"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { cancelBooking, confirmVenue as confirmVenueOp } from "@/lib/bookingOps";
import { refundPayment, stripeEnabled } from "@/lib/stripe";

export async function confirmVenue(token: string) {
  const b = await db.booking.findUnique({ where: { token } });
  if (b && b.startsAt > new Date()) await confirmVenueOp(b.id, "CLIENT");
  revalidatePath(`/reservation/${token}`);
}

export async function cancelByClient(token: string) {
  const b = await db.booking.findUnique({ where: { token } });
  if (b && b.startsAt > new Date() && !["CANCELLED", "COMPLETED"].includes(b.status)) {
    // Totalité payée par carte : seul l'acompte reste acquis (règles du salon), le reste est remboursé tout de suite.
    const extra = b.paidOnlineCents - b.refundedCents - b.depositCents;
    if (b.paymentMode === "FULL" && extra > 0 && b.paymentRef?.startsWith("pi_") && stripeEnabled()) {
      await refundPayment(b.id, b.paymentRef, extra, "Annulation par la cliente : part au-delà de l'acompte").catch((e) => console.error("Stripe :", e));
    }
    await cancelBooking(b.id, "CLIENT");
  }
  revalidatePath(`/reservation/${token}`);
}
