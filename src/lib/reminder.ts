import type { EmailSettings } from "./settings";
import { addDays, parisParts, parisToUtc, toMinutes } from "./time";

const H = 3600000;

/**
 * Heure d'envoi du rappel « Je confirme ma venue ».
 * - Normalement : X heures avant le rendez-vous (24h par défaut).
 * - Jamais la nuit : en dehors de la plage d'envoi (8h–21h), il part plus tôt, à 20h la veille.
 * - Réservation tardive (ex. réservé à 17h pour demain 16h) : pas de rappel le soir même,
 *   il part le matin du rendez-vous à 8h (ou la veille au matin si le RDV est tôt / après minuit).
 * - Rendez-vous le jour même : pas de rappel (la confirmation vient de partir).
 * `ready` = moment où le rendez-vous a été confirmé.
 */
export function reminderAt(startsAt: Date, ready: Date, m: Pick<EmailSettings, "reminderHours" | "sendFrom" | "sendUntil">): Date | null {
  const from = toMinutes(m.sendFrom);
  const until = toMinutes(m.sendUntil);
  const inWindow = (d: Date) => {
    const t = toMinutes(parisParts(d).time);
    return t >= from && t < until;
  };
  const lastSlot = (date: string) => parisToUtc(date, minutesToHHMM(Math.max(from, until - 60)));

  let at = new Date(startsAt.getTime() - m.reminderHours * H);
  if (!inWindow(at)) {
    const p = parisParts(at);
    // Trop tôt le matin -> la veille au soir ; trop tard le soir -> le soir même, plus tôt
    at = toMinutes(p.time) < from ? lastSlot(addDays(p.date, -1)) : lastSlot(p.date);
  }
  if (at.getTime() >= ready.getTime() + 30 * 60000) return at;

  // Réservation trop récente pour le rappel « normal »
  const startDay = parisParts(startsAt).date;
  if (startDay === parisParts(ready).date) return null;
  for (const day of [startDay, addDays(startDay, -1)]) {
    const morning = parisToUtc(day, m.sendFrom);
    if (morning.getTime() >= ready.getTime() + 30 * 60000 && morning.getTime() <= startsAt.getTime() - 2 * H) return morning;
  }
  return null;
}

function minutesToHHMM(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
