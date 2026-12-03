import { cache } from "react";
import { db } from "./db";
import type { Gift } from "./booking-rules";
export { depositFor } from "./booking-rules";

export type HeroSettings = {
  mediaType: "video" | "image";
  videoUrl: string;
  imageUrl: string;
  posterUrl: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  overlay: number; // 0-80 (%)
  // Version anglaise (vide = texte français)
  eyebrowEn: string;
  titleEn: string;
  subtitleEn: string;
  ctaLabelEn: string;
};

export type GalleryItem = { id: string; type: "image" | "video"; url: string; caption: string; captionEn?: string };

export type SiteSettings = {
  brandName: string;
  tagline: string;
  areaLabel: string; // adresse publique (quartier)
  privateAddress: string; // envoyée uniquement après réservation
  accessInfo: string;
  instagram: string;
  snapchat: string; // identifiant Snapchat (vide = pas d'icône)
  adminEmail: string; // reçoit les alertes
  aboutTitle: string;
  aboutText: string;
  aboutImageUrl: string;
  googleReviewUrl: string;
  gallery: GalleryItem[];
  taglineEn: string;
  areaLabelEn: string;
  accessInfoEn: string;
  aboutTitleEn: string;
  aboutTextEn: string;
};

export type BookingSettings = {
  allowDeposit: boolean;
  allowFull: boolean;
  depositType: "percent" | "fixed";
  depositPercent: number; // ex. 50 = 50 % du total
  depositCents: number; // si montant fixe
  slotStepMin: number; // intervalle entre deux créneaux (60 = toutes les heures)
  minNoticeHours: number;
  bookingWindowDays: number; // jusqu'à combien de jours à l'avance on peut réserver
  rules: Rule[];
};

export type Rule = { title: string; text: string; titleEn?: string; textEn?: string };

export type Announcement = {
  id: string;
  text: string;
  linkLabel: string;
  textEn?: string;
  linkLabelEn?: string;
  linkUrl: string;
  style: "bar" | "popup";
  bg: string;
  fg: string;
  active: boolean;
  startDate: string; // "YYYY-MM-DD" ou ""
  endDate: string;
};

export type LoyaltySettings = {
  enabled: boolean;
  visitsForReward: number;
  rewardPercent: number;
  rewardCapCents: number; // plafond de la réduction fidélité (0 = aucun)
  welcome: Gift & { days: number }; // cadeau à la création de l'espace
  referral: Gift & { days: number }; // pour la marraine ET la filleule
  birthdayEnabled: boolean;
  birthdayLabel: string;
  birthdayLabelEn: string;
  birthday: Gift;
  birthdayDaysBefore: number;
  birthdayDaysAfter: number;
};

export type EmailSettings = {
  reminderHours: number;
  confirmNudgeHours: number; // relance X h après le rappel si pas de réponse
  sendFrom: string; // plage horaire d'envoi des rappels (jamais la nuit)
  sendUntil: string;
  thanksEnabled: boolean;
  relanceEnabled: boolean;
  relance1Days: number;
  relance2Days: number;
  relance3Days: number;
  relance3Label: string;
  relance3LabelEn: string;
  relance3Cents: number;
  birthdayEmailDays: number[]; // [30, 15, 5]
  profileNudgeDays: number;
};

export type LegalSettings = {
  ownerName: string; // nom et prénom de l'entrepreneuse
  legalStatus: string;
  siret: string;
  legalAddress: string; // adresse de l'entreprise (ou de domiciliation)
  contactEmail: string;
  contactPhone: string;
  vatNote: string;
  insurance: string; // assurance RC pro (facultatif)
  mediatorName: string; // médiateur de la consommation (obligatoire)
  mediatorUrl: string;
  hostName: string;
  hostAddress: string;
  cancelPolicy: string; // report / annulation par la cliente
  cancelPolicyEn: string;
  updatedAt: string; // "YYYY-MM-DD"
};

export const DEFAULTS = {
  hero: {
    mediaType: "image",
    videoUrl: "",
    imageUrl: "",
    posterUrl: "",
    eyebrow: "Nail artist · Lyon 9",
    title: "L'art de sublimer tes mains",
    subtitle: "",
    ctaLabel: "Réserver ma pose",
    overlay: 35,
    eyebrowEn: "Nail artist · Lyon 9",
    titleEn: "The art of beautiful hands",
    subtitleEn: "",
    ctaLabelEn: "Book my appointment",
  } as HeroSettings,
  site: {
    brandName: "Nails by XO",
    tagline: "Nail artist · Méthode gel · Lyon 9",
    areaLabel: "69009 · La Duchère, Lyon",
    privateAddress: "",
    accessInfo: "",
    instagram: "nailsbyxo69",
    snapchat: "",
    adminEmail: "",
    aboutTitle: "Une pose, une signature",
    aboutText:
      "Je suis prothésiste ongulaire à Lyon 9. Méthode gel, formée deux fois, je prends le temps de créer avec toi une pose qui te ressemble — des teintes naturelles les plus délicates au nail art le plus fou.",
    aboutImageUrl: "",
    googleReviewUrl: "",
    gallery: [],
    taglineEn: "Nail artist · Gel method · Lyon 9",
    areaLabelEn: "69009 · La Duchère, Lyon",
    accessInfoEn: "",
    aboutTitleEn: "One set, one signature",
    aboutTextEn:
      "I'm a nail technician in Lyon 9. Gel method, trained twice: I take the time to create a set that looks like you — from the most delicate natural shades to the wildest nail art.",
  } as SiteSettings,
  booking: {
    allowDeposit: true,
    allowFull: true,
    depositType: "percent",
    depositPercent: 50,
    depositCents: 2000,
    slotStepMin: 60,
    minNoticeHours: 12,
    bookingWindowDays: 31,
    rules: [
      {
        title: "Acompte",
        text: "Un acompte de {acompte} est demandé pour réserver. Il est déduit du prix final. Il n'est pas remboursable, sauf en cas d'annulation de ma part.",
        titleEn: "Deposit",
        textEn: "A {acompte} deposit is required to book. It is deducted from the final price. It is non-refundable, unless I cancel.",
      },
      {
        title: "Confirmation",
        text: "Merci de confirmer ta venue grâce au lien reçu par e-mail avant ton rendez-vous.",
        titleEn: "Confirmation",
        textEn: "Please confirm you're coming using the link in the e-mail you receive before your appointment.",
      },
      {
        title: "Retards",
        text: "10 min de retard : +5 €. 15 min : +10 €. À partir de 20 min, le rendez-vous est annulé et l'acompte conservé.",
        titleEn: "Lateness",
        textEn: "10 min late: +€5. 15 min: +€10. From 20 min, the appointment is cancelled and the deposit kept.",
      },
      { title: "Accompagnateurs", text: "Les accompagnateurs ne sont pas acceptés.", titleEn: "Guests", textEn: "Please come alone: guests are not allowed." },
      { title: "Pédicure", text: "Je ne réalise pas de pédicure.", titleEn: "Pedicures", textEn: "I don't do pedicures." },
    ],
  } as BookingSettings,
  loyalty: {
    enabled: true,
    visitsForReward: 5,
    rewardPercent: 50,
    rewardCapCents: 3000,
    welcome: { type: "amount", cents: 500, percent: 10, capCents: 0, days: 180 },
    referral: { type: "amount", cents: 500, percent: 10, capCents: 0, days: 365 },
    birthdayEnabled: true,
    birthdayLabel: "Ton cadeau d'anniversaire",
    birthdayLabelEn: "Your birthday gift",
    birthday: { type: "amount", cents: 500, percent: 10, capCents: 0 },
    birthdayDaysBefore: 30,
    birthdayDaysAfter: 15,
  } as LoyaltySettings,
  email: {
    reminderHours: 24,
    confirmNudgeHours: 4,
    sendFrom: "08:00",
    sendUntil: "21:00",
    thanksEnabled: true,
    relanceEnabled: true,
    relance1Days: 18,
    relance2Days: 28,
    relance3Days: 45,
    relance3Label: "un petit cadeau de {montant} sur ta prochaine pose",
    relance3LabelEn: "a little {montant} gift on your next set",
    relance3Cents: 500,
    birthdayEmailDays: [30, 15, 5],
    profileNudgeDays: 7,
  } as EmailSettings,
  announcements: {
    items: [] as Announcement[],
  },
  // Questions fréquentes (page Prestations & tarifs). {acompte} = l'acompte réglé dans Planning.
  faq: {
    items: [
      {
        q: "Comment réserver et payer ?",
        a: "Directement sur le site : tu choisis ta prestation et ton créneau, puis tu règles l'acompte ({acompte}) ou la totalité par carte, en ligne et en toute sécurité.",
        qEn: "How do I book and pay?",
        aEn: "Right here on the website: pick your service and time slot, then pay the deposit ({acompte}) or the full amount by card, online and securely.",
      },
      {
        q: "L'acompte est-il remboursable ?",
        a: "Il est déduit du prix final. Il n'est pas remboursable, sauf si c'est moi qui annule le rendez-vous.",
        qEn: "Is the deposit refundable?",
        aEn: "It is deducted from the final price. It is non-refundable, unless I cancel the appointment.",
      },
      {
        q: "Combien de temps dure un rendez-vous ?",
        a: "La durée est indiquée sous chaque prestation, options comprises au moment de réserver.",
        qEn: "How long does an appointment take?",
        aEn: "The duration is shown under each service, and includes any options when you book.",
      },
      {
        q: "J'ai déjà une pose, que faire ?",
        a: "Ajoute une dépose à ta réservation (catégorie « Dépose ») pour que le temps soit prévu.",
        qEn: "I already have a set on, what should I do?",
        aEn: "Add a removal to your booking (\"Removal\" category) so the time is planned.",
      },
      {
        q: "Où se trouve le salon ?",
        a: "À la Duchère, Lyon 9. L'adresse exacte t'est envoyée avec la confirmation de ton rendez-vous.",
        qEn: "Where is the studio?",
        aEn: "In La Duchère, Lyon 9. The exact address is sent with your booking confirmation.",
      },
      {
        q: "Faites-vous la pédicure ?",
        a: "Non, je m'occupe uniquement des mains.",
        qEn: "Do you do pedicures?",
        aEn: "No, I only do hands.",
      },
    ] as { q: string; a: string; qEn?: string; aEn?: string }[],
  },
  // Photo choisie à la main pour chaque catégorie (cartes de l'accueil). Vide = photo automatique.
  categoryPhotos: {
    byId: {} as Record<string, string>,
  },
  legal: {
    ownerName: "",
    legalStatus: "Entrepreneur individuel (micro-entreprise)",
    siret: "",
    legalAddress: "",
    contactEmail: "",
    contactPhone: "",
    vatNote: "TVA non applicable, article 293 B du Code général des impôts",
    insurance: "",
    mediatorName: "",
    mediatorUrl: "",
    hostName: "Vercel Inc.",
    hostAddress: "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
    cancelPolicy:
      "Tu peux déplacer ton rendez-vous une fois, en me prévenant au moins 48 h à l'avance : ton acompte est reporté sur le nouveau créneau. En deçà de 48 h, ou en cas d'absence, l'acompte reste acquis.",
    cancelPolicyEn:
      "You can move your appointment once, if you let me know at least 48 hours in advance: your deposit is carried over to the new slot. With less than 48 hours' notice, or if you don't show up, the deposit is kept.",
    updatedAt: "2026-11-26",
  } as LegalSettings,
};

export type SettingKey = keyof typeof DEFAULTS;
type SettingValue<K extends SettingKey> = (typeof DEFAULTS)[K];

/** Tous les réglages en UNE requête, partagée par toute la page (mise en page + page + composants). */
const allSettings = cache(async () => {
  const rows = await db.setting.findMany({ where: { key: { in: Object.keys(DEFAULTS) } } });
  return new Map(rows.map((r) => [r.key, r.value]));
});

function parse<K extends SettingKey>(key: K, raw: string | undefined): SettingValue<K> {
  const base = DEFAULTS[key];
  if (!raw) return base;
  try {
    return { ...base, ...JSON.parse(raw) };
  } catch {
    return base;
  }
}

export async function getSetting<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
  return parse(key, (await allSettings()).get(key));
}

export async function saveSetting<K extends SettingKey>(key: K, value: Partial<SettingValue<K>>) {
  // Lecture fraîche (pas la copie de la page) pour ne jamais écraser un réglage enregistré juste avant
  const current = parse(key, (await db.setting.findUnique({ where: { key } }))?.value);
  const merged = { ...current, ...value };
  await db.setting.upsert({
    where: { key },
    create: { key, value: JSON.stringify(merged) },
    update: { value: JSON.stringify(merged) },
  });
  return merged;
}
