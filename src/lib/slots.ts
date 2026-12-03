import { db } from "./db";
import { getSetting } from "./settings";
import { closeMinutes, surchargeStart, toMin } from "./booking-rules";
import { addDays, fromMinutes, parisToUtc, todayParis, weekdayOf } from "./time";

const PENDING_HOLD_MIN = 30; // un créneau en attente de paiement reste bloqué 30 min

/** Les clientes peuvent réserver d'aujourd'hui jusqu'à X jours (réglable dans l'admin). */
export async function bookingHorizon() {
  const s = await getSetting("booking");
  const today = todayParis();
  return { from: today, to: addDays(today, Math.max(1, s.bookingWindowDays)) };
}

export type DayExtra = { from: number; cents: number }; // majoration à partir de `from` (minutes)

/**
 * Créneaux libres par jour. Les heures après minuit sont notées "25:00" (= 1h du matin le lendemain),
 * rattachées à la journée d'ouverture.
 */
export async function getAvailability(durationMin: number, from: string, to: string, excludeBookingId?: string) {
  const s = await getSetting("booking");
  const workdays = new Map((await db.workDay.findMany()).map((w) => [w.weekday, w]));
  const rangeStart = parisToUtc(from, "00:00");
  const rangeEnd = parisToUtc(addDays(to, 2), "00:00"); // +1 jour pour les soirées après minuit
  const holdCutoff = new Date(Date.now() - PENDING_HOLD_MIN * 60000);

  const [bookings, offs] = await Promise.all([
    db.booking.findMany({
      where: {
        startsAt: { lt: rangeEnd },
        endsAt: { gt: rangeStart },
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
        OR: [
          { status: { in: ["AWAITING", "CONFIRMED", "COMPLETED"] } },
          { status: "PENDING_PAYMENT", createdAt: { gt: holdCutoff } },
        ],
      },
      select: { startsAt: true, endsAt: true },
    }),
    db.timeOff.findMany({
      where: { startsAt: { lt: rangeEnd }, endsAt: { gt: rangeStart } },
      select: { startsAt: true, endsAt: true },
    }),
  ]);
  const busy = [...bookings, ...offs].map((b) => [b.startsAt.getTime(), b.endsAt.getTime()]);
  const earliest = Date.now() + s.minNoticeHours * 3600000;
  const step = Math.max(15, s.slotStepMin);

  const days: Record<string, string[]> = {};
  const extra: Record<string, DayExtra> = {};
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const wd = workdays.get(weekdayOf(day));
    if (!wd?.isOpen) continue;
    const open = toMin(wd.openTime);
    const close = closeMinutes(wd.openTime, wd.closeTime);
    const bs = wd.breakStart ? toMin(wd.breakStart) : null;
    const be = wd.breakEnd ? toMin(wd.breakEnd) : null;
    const slots: string[] = [];
    for (let m = open; m + durationMin <= close; m += step) {
      if (bs !== null && be !== null && m < be && m + durationMin > bs) continue;
      const start = parisToUtc(day, fromMinutes(m)).getTime();
      const end = start + durationMin * 60000;
      if (start < earliest) continue;
      if (busy.some(([a, b]) => start < b && end > a)) continue;
      slots.push(fromMinutes(m));
    }
    if (slots.length) days[day] = slots;
    const sFrom = surchargeStart(wd.openTime, wd.surchargeFrom);
    if (sFrom !== null && wd.surchargeCents > 0) extra[day] = { from: sFrom, cents: wd.surchargeCents };
  }
  return { days, extra };
}

export async function isSlotAvailable(durationMin: number, date: string, time: string) {
  const { from, to } = await bookingHorizon();
  if (date < from || date > to) return false;
  const { days } = await getAvailability(durationMin, date, date);
  return (days[date] ?? []).includes(time);
}

/** Majoration soirée applicable à un créneau. */
export async function surchargeFor(date: string, time: string) {
  const wd = await db.workDay.findUnique({ where: { weekday: weekdayOf(date) } });
  if (!wd || !wd.surchargeCents) return 0;
  const sFrom = surchargeStart(wd.openTime, wd.surchargeFrom);
  return sFrom !== null && toMin(time) >= sFrom ? wd.surchargeCents : 0;
}

/**
 * Prochaine soirée réservable (créneau qui démarre après l'heure de majoration), d'après le planning de l'admin :
 * délai minimum, fermetures, rendez-vous déjà pris et limite de réservation compris.
 * Durée testée : la plus courte prestation de la 1re catégorie (une vraie pose, pas une simple dépose).
 * null = aucune soirée libre dans la période réservable.
 */
export async function nextEveningSlot() {
  const evening = await db.workDay.count({ where: { isOpen: true, surchargeCents: { gt: 0 }, surchargeFrom: { not: null } } });
  if (!evening) return null;
  const cat = await db.category.findFirst({
    where: { services: { some: { active: true } } },
    orderBy: { position: "asc" },
    select: { services: { where: { active: true }, orderBy: { durationMin: "asc" }, take: 1, select: { durationMin: true } } },
  });
  const duration = cat?.services[0]?.durationMin ?? 60;
  const { from, to } = await bookingHorizon();
  const { days, extra } = await getAvailability(duration, from, to);
  for (const day of Object.keys(days).sort()) {
    const ex = extra[day];
    if (!ex) continue;
    const time = days[day].find((t) => toMin(t) >= ex.from);
    if (time) return { date: day, time };
  }
  return null;
}
