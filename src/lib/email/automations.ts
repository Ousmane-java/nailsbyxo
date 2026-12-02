import { db } from "../db";
import { settleCheckout } from "../stripe";
import { euros } from "../money";
import { getSetting } from "../settings";
import { addDays, diffDays, parisParts, parisToUtc, todayParis, toMinutes } from "../time";
import { reminderAt } from "../reminder";
import { giftText, giftToReward } from "../booking-rules";
import { sendEmail } from "./send";
import { T } from "./templates";
import { sendReminder, sendThanks } from "../bookingOps";

const H = 3600000;
const D = 24 * H;

/**
 * Tous les envois automatiques. Idempotent (dedupeKey) : peut tourner toutes les heures.
 * Déclenché par /api/cron (Vercel Cron plus tard) ou par le bouton de l'admin.
 */
export async function runAutomations(now = new Date()) {
  const [site, mail, loyalty] = await Promise.all([getSetting("site"), getSetting("email"), getSetting("loyalty")]);
  const counts: Record<string, number> = {};
  const done = (k: string, r: { createdAt: Date } | null) => {
    if (r && r.createdAt.getTime() >= now.getTime() - 5000) counts[k] = (counts[k] ?? 0) + 1;
  };
  const today = todayParis();

  // 0. Libère les créneaux non payés depuis plus de 30 min.
  //    Avec Stripe : si la cliente a finalement payé, la réservation est validée ; sinon sa page de paiement est fermée.
  const stale = await db.booking.findMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - 30 * 60000) } },
    select: { id: true, paymentRef: true },
  });
  let released = 0;
  for (const b of stale) {
    if (b.paymentRef?.startsWith("cs_")) {
      const paid = await settleCheckout(b.paymentRef).catch(() => false);
      if (paid) {
        counts["Paiements Stripe rattrapés"] = (counts["Paiements Stripe rattrapés"] ?? 0) + 1;
        continue;
      }
    }
    const r = await db.booking.updateMany({ where: { id: b.id, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "SYSTEM" } });
    released += r.count;
  }
  if (released) counts["Réservations non payées libérées"] = released;

  // 1. Rappels « Je confirme ma venue » à l'heure calculée (jamais la nuit), puis relance si pas de réponse
  const upcoming = await db.booking.findMany({
    where: { status: "CONFIRMED", startsAt: { gt: now, lte: new Date(now.getTime() + (mail.reminderHours + 48) * H) } },
    include: { client: true, service: true, emails: { where: { kind: "REMINDER" }, orderBy: { createdAt: "asc" }, take: 1 } },
  });
  const inWindow = () => {
    const t = toMinutes(parisParts(now).time);
    return t >= toMinutes(mail.sendFrom) && t < toMinutes(mail.sendUntil);
  };
  for (const b of upcoming) {
    // Venue déjà confirmée par la cliente : ni rappel ni relance (inutile, et source de confusion)
    if (b.clientConfirmedAt) continue;
    let sent = b.emails[0];
    if (!sent) {
      const at = reminderAt(b.startsAt, b.confirmedAt ?? b.createdAt, mail);
      if (!at || now < at) continue;
      const r = await sendReminder(b.id);
      done("Rappels", r);
      if (!r) continue;
      sent = r;
    }
    const nudgeTime = sent.createdAt.getTime() + mail.confirmNudgeHours * H;
    if (!b.clientConfirmedAt && now.getTime() >= nudgeTime && inWindow() && b.startsAt.getTime() - now.getTime() >= 2 * H) {
      done("Relances de confirmation", await sendEmail({ kind: "CONFIRM_NUDGE", to: b.client.email, ...T.confirmNudge(b.client, b), clientId: b.clientId, bookingId: b.id, dedupeKey: `nudge:${b.id}` }));
      if (site.adminEmail) {
        const name = `${b.client.firstName} ${b.client.lastName}`.trim();
        await sendEmail({ kind: "ADMIN_UNCONFIRMED", to: site.adminEmail, ...T.adminUnconfirmed(name, b), bookingId: b.id, dedupeKey: `admin-unconfirmed:${b.id}` });
      }
    }
  }

  // 2. Merci + avis, le lendemain de la visite
  if (mail.thanksEnabled) {
    const finished = await db.booking.findMany({
      where: { status: "COMPLETED", endsAt: { gte: new Date(now.getTime() - 3 * D), lte: new Date(now.getTime() - 18 * H) } },
    });
    for (const b of finished) done("Merci + avis", await sendThanks(b.id));
  }

  // Marketing : uniquement les e-mails qui ont accepté
  const optIns = await db.client.findMany({
    where: { marketingOptIn: true },
    include: {
      bookings: {
        where: { status: { in: ["COMPLETED", "CONFIRMED", "AWAITING", "PENDING_PAYMENT"] } },
        orderBy: { startsAt: "desc" },
        take: 5,
      },
    },
  });

  for (const c of optIns) {
    const future = c.bookings.find((b) => b.startsAt > now && b.status !== "COMPLETED");
    const last = c.bookings.find((b) => b.status === "COMPLETED");

    // 3. Les 3 relances après rendez-vous
    if (mail.relanceEnabled && last && !future) {
      const days = diffDays(parisParts(last.startsAt).date, today);
      const step = days >= mail.relance3Days ? 3 : days >= mail.relance2Days ? 2 : days >= mail.relance1Days ? 1 : 0;
      if (step && days <= mail.relance3Days + 30) {
        let offer = "";
        if (step === 3 && mail.relance3Cents > 0) {
          const en = c.lang === "en";
          // « {montant} » dans le texte = la valeur du cadeau réglée juste en dessous.
          offer = (en ? mail.relance3LabelEn || mail.relance3Label : mail.relance3Label).replaceAll("{montant}", euros(mail.relance3Cents, en ? "en" : "fr"));
          const alreadySent = await db.emailLog.findUnique({ where: { dedupeKey: `relance3:${last.id}` } });
          if (!alreadySent) {
            await db.reward.create({
              data: { clientId: c.id, kind: "COMEBACK", label: "Cadeau « Tu nous manques »", amountCents: mail.relance3Cents, validFrom: now, validUntil: new Date(now.getTime() + 30 * D) },
            });
          }
          if (!c.passwordHash) offer += en ? " — create your account with this e-mail to use it" : " — crée ton espace avec cet e-mail pour en profiter";
        }
        done(`Relance ${step}`, await sendEmail({ kind: `RELANCE_${step}`, to: c.email, ...T.relance(step as 1 | 2 | 3, c, offer), clientId: c.id, dedupeKey: `relance${step}:${last.id}` }));
      }
    }

    // 4. Rappel profil (anniversaire manquant)
    if (c.passwordHash && !c.birthdayMonth && c.accountCreatedAt && c.accountCreatedAt.getTime() <= now.getTime() - mail.profileNudgeDays * D) {
      done("Rappel profil", await sendEmail({ kind: "PROFILE", to: c.email, ...T.profileNudge(c), clientId: c.id, dedupeKey: `profile:${c.id}` }));
    }
  }

  // 5. Anniversaires (clientes avec compte et date renseignée)
  if (loyalty.birthdayEnabled) {
    const bdays = await db.client.findMany({
      where: { passwordHash: { not: null }, birthdayDay: { not: null }, birthdayMonth: { not: null } },
    });
    for (const c of bdays) {
      const bd = nextBirthday(today, c.birthdayMonth!, c.birthdayDay!, loyalty.birthdayDaysAfter);
      const daysLeft = diffDays(today, bd);
      if (daysLeft > loyalty.birthdayDaysBefore || daysLeft < -loyalty.birthdayDaysAfter) continue;
      const year = bd.slice(0, 4);
      const tag = `birthday:${year}`;
      if (!(await db.reward.findFirst({ where: { clientId: c.id, kind: "BIRTHDAY", validFrom: parisToUtc(addDays(bd, -loyalty.birthdayDaysBefore), "00:00") } }))) {
        await db.reward.create({
          data: {
            clientId: c.id,
            kind: "BIRTHDAY",
            label: loyalty.birthdayLabel,
            ...giftToReward(loyalty.birthday),
            validFrom: parisToUtc(addDays(bd, -loyalty.birthdayDaysBefore), "00:00"),
            validUntil: parisToUtc(addDays(bd, loyalty.birthdayDaysAfter + 1), "00:00"),
          },
        });
        counts["Cadeaux anniversaire créés"] = (counts["Cadeaux anniversaire créés"] ?? 0) + 1;
      }
      if (!c.marketingOptIn || daysLeft < 0) continue;
      // Stop si elle a déjà réservé pour la période
      const booked = await db.booking.findFirst({
        where: {
          clientId: c.id,
          status: { in: ["CONFIRMED", "AWAITING", "PENDING_PAYMENT"] },
          startsAt: { gt: now, lt: parisToUtc(addDays(bd, loyalty.birthdayDaysAfter + 1), "00:00") },
        },
      });
      if (booked) continue;
      const stage = [...mail.birthdayEmailDays].sort((a, b) => a - b).find((d) => daysLeft <= d);
      if (stage === undefined) continue;
      done("Anniversaires", await sendEmail({ kind: `BIRTHDAY_${stage}`, to: c.email, ...T.birthday(
            daysLeft,
            c,
            c.lang === "en"
              ? `${loyalty.birthdayLabelEn || "Your birthday gift"}: ${giftText(loyalty.birthday, "en")}`
              : `${loyalty.birthdayLabel} : ${giftText(loyalty.birthday)}`,
          ), clientId: c.id, dedupeKey: `bday${stage}:${c.id}:${tag}` }));
    }
  }

  return counts;
}

function nextBirthday(today: string, month: number, day: number, graceDays: number): string {
  const make = (y: number) => {
    const d = new Date(Date.UTC(y, month - 1, day));
    if (d.getUTCMonth() !== month - 1) d.setUTCDate(0); // 29 février -> 28
    return d.toISOString().slice(0, 10);
  };
  const y = Number(today.slice(0, 4));
  const thisYear = make(y);
  return diffDays(today, thisYear) < -graceDays ? make(y + 1) : thisYear;
}
