// Règles de calcul partagées entre le serveur et la page de réservation (aucun accès base de données ici).

/** Montant de l'acompte pour un total donné. */
export function depositFor(
  totalCents: number,
  s: { depositType: "percent" | "fixed"; depositPercent: number; depositCents: number },
) {
  const d = s.depositType === "percent" ? Math.round((totalCents * s.depositPercent) / 100) : s.depositCents;
  return Math.max(0, Math.min(totalCents, d));
}

type DepositSettings = { depositType: "percent" | "fixed"; depositPercent: number; depositCents: number };

/**
 * Texte d'une règle du salon : « {acompte} » est remplacé par l'acompte réglé dans Planning
 * (ex. « 50 % » ou « 20 € »), pour que les règles restent justes quand le réglage change.
 */
export function fillRule(text: string, s: DepositSettings, lang: "fr" | "en" = "fr") {
  if (!text.includes("{acompte}")) return text;
  const pct = lang === "en" ? `${s.depositPercent}%` : `${s.depositPercent} %`;
  const fixed = lang === "en" ? `€${(s.depositCents / 100).toFixed(s.depositCents % 100 ? 2 : 0)}` : `${(s.depositCents / 100).toFixed(s.depositCents % 100 ? 2 : 0).replace(".", ",")} €`;
  return text.replaceAll("{acompte}", s.depositType === "percent" ? pct : fixed);
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Fermeture en minutes depuis minuit du jour d'ouverture (02:00 après 12:00 = 26h). */
export function closeMinutes(openTime: string, closeTime: string) {
  const o = toMin(openTime);
  const c = toMin(closeTime);
  return c <= o ? c + 1440 : c;
}

/** Début de la majoration en minutes depuis minuit du jour d'ouverture (ou null). */
export function surchargeStart(openTime: string, surchargeFrom: string | null | undefined) {
  if (!surchargeFrom) return null;
  const s = toMin(surchargeFrom);
  return s < toMin(openTime) ? s + 1440 : s;
}

/** Créneau "HH:MM" (heures >= 24 = après minuit) -> "14h00", "1h00" (en anglais : "14:00", "01:00"). */
export function fmtSlot(t: string, lang: Lang = "fr") {
  const [h, m] = t.split(":").map(Number);
  return lang === "en" ? `${String(h % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}` : `${h % 24}h${String(m).padStart(2, "0")}`;
}

export const isNightSlot = (t: string) => Number(t.split(":")[0]) >= 24;

// ---------- Cadeaux (bienvenue, parrainage, anniversaire, fidélité)
export type Gift = { type: "amount" | "percent"; cents: number; percent: number; capCents: number };

type Lang = "fr" | "en";
const eur = (c: number, lang: Lang = "fr") => {
  const n = (c / 100).toFixed(c % 100 ? 2 : 0);
  return lang === "en" ? `€${n}` : `${n.replace(".", ",")} €`;
};
const pct = (p: number, lang: Lang) => (lang === "en" ? `-${p}%` : `-${p} %`);

export const giftActive = (g: Gift) => (g.type === "percent" ? g.percent > 0 : g.cents > 0);

/** "5 €" ou "-10 %" (+ "max 6 €" si plafond) */
export function giftText(g: Gift, lang: Lang = "fr") {
  if (g.type === "amount") return eur(g.cents, lang);
  return `${pct(g.percent, lang)}${g.capCents > 0 ? ` (max ${eur(g.capCents, lang)})` : ""}`;
}

/** Champs à enregistrer sur un cadeau (Reward) */
export function giftToReward(g: Gift) {
  return g.type === "percent"
    ? { amountCents: 0, percent: g.percent, capCents: g.capCents }
    : { amountCents: g.cents, percent: 0, capCents: 0 };
}

/** Valeur réelle d'un cadeau sur une prestation (plafonnée, jamais plus que le prix). */
export function rewardValue(subtotal: number, r: { amountCents: number; percent: number; capCents: number }) {
  const v = r.percent ? Math.round((subtotal * r.percent) / 100) : r.amountCents;
  const capped = r.percent && r.capCents > 0 ? Math.min(v, r.capCents) : v;
  return Math.max(0, Math.min(subtotal, capped));
}

/** Affichage d'un cadeau existant */
export function rewardText(r: { amountCents: number; percent: number; capCents: number }, lang: Lang = "fr") {
  return r.percent ? `${pct(r.percent, lang)}${r.capCents > 0 ? ` (max ${eur(r.capCents, lang)})` : ""}` : eur(r.amountCents, lang);
}

/** "5 € offerts" ou "-10 %" : pour les phrases du site et des e-mails */
export function giftPhrase(g: Gift, lang: Lang = "fr") {
  if (lang === "en") {
    if (g.type === "amount") return `${eur(g.cents, "en")} off`;
    return `${g.percent}% off${g.capCents > 0 ? ` (max ${eur(g.capCents, "en")})` : ""}`;
  }
  return g.type === "amount" ? `${giftText(g)} offerts` : giftText(g);
}

/** Nom d'un cadeau dans la langue du site (les noms sont enregistrés en français). */
export function rewardLabel(r: { kind: string; label: string }, lang: Lang = "fr") {
  if (lang === "fr") return r.label;
  const en: Record<string, string> = { WELCOME: "Welcome gift", REFERRAL: "Referral gift", LOYALTY: "Loyalty card", BIRTHDAY: "Birthday gift" };
  return en[r.kind] ?? r.label;
}

// ---------- Codes promo
type PromoLike = { type: string; percent: number; amountCents: number; capCents: number };

/** Réduction d'un code promo sur le montant de la prestation (hors majoration soirée). */
export function promoValue(subtotal: number, p: PromoLike) {
  return rewardValue(subtotal, { percent: p.type === "percent" ? p.percent : 0, amountCents: p.type === "amount" ? p.amountCents : 0, capCents: p.capCents });
}

/** « -10 % (max 15 €) » ou « -5 € » */
export function promoText(p: PromoLike, lang: Lang = "fr") {
  return p.type === "percent" ? `${pct(p.percent, lang)}${p.capCents > 0 ? ` (max ${eur(p.capCents, lang)})` : ""}` : `-${eur(p.amountCents, lang)}`;
}

/** Libellé de la réduction d'une réservation (cadeau ou code promo), dans la langue voulue. */
export function discountText(b: { discountLabel: string }, lang: Lang = "fr") {
  if (b.discountLabel.startsWith("Code promo ")) return lang === "en" ? `Promo code ${b.discountLabel.slice(11)}` : b.discountLabel;
  return lang === "en" ? "Your gift" : b.discountLabel;
}
