// Toutes les heures du salon sont exprimées en heure de Paris, quel que soit le serveur.
export const TZ = "Europe/Paris";

function offsetMinutes(at: Date): number {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = part?.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  return (m[1] === "+" ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3]));
}

/** "2026-12-03" + "14:30" (heure de Paris) -> Date UTC */
export function parisToUtc(dateStr: string, time: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const off = offsetMinutes(new Date(guess));
  let res = guess - off * 60000;
  const off2 = offsetMinutes(new Date(res));
  if (off2 !== off) res = guess - off2 * 60000;
  return new Date(res);
}

/** Date -> { date: "YYYY-MM-DD", time: "HH:MM", weekday } en heure de Paris */
export function parisParts(at: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, time: `${get("hour")}:${get("minute")}`, weekday: weekdayOf(date) };
}

export function todayParis(): string {
  return parisParts(new Date()).date;
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function weekdayOf(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function diffDays(a: string, b: string): number {
  const toT = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toT(b) - toT(a)) / 86400000);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

type L = "fr" | "en";
const LOC = { fr: "fr-FR", en: "en-GB" };

export function fmtDate(at: Date, opts: Intl.DateTimeFormatOptions = {}, lang: L = "fr") {
  return new Intl.DateTimeFormat(LOC[lang], { timeZone: TZ, ...opts }).format(at);
}

export function fmtLong(at: Date, lang: L = "fr") {
  return fmtDate(at, { weekday: "long", day: "numeric", month: "long" }, lang);
}

export function fmtTime(at: Date, lang: L = "fr") {
  return fmtDate(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, lang);
}

export function fmtDateTime(at: Date, lang: L = "fr") {
  return `${fmtLong(at, lang)} ${lang === "en" ? "at" : "à"} ${fmtTime(at, lang)}`;
}

export const WEEKDAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
export const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const weekdays = (lang: L) => (lang === "en" ? WEEKDAYS_EN : WEEKDAYS);
export const months = (lang: L) => (lang === "en" ? MONTHS_EN : MONTHS);
export const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
