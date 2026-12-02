import { T } from "@/lib/email/templates";

// Données fictives pour prévisualiser chaque modèle dans l'admin.
const c = { firstName: "Inès", unsubscribeToken: "exemple" };
const b = {
  token: "exemple",
  startsAt: new Date(Date.now() + 3 * 86400000),
  totalCents: 5000,
  paidOnlineCents: 1000,
  discountCents: 0,
  discountLabel: "",
  optionsJson: JSON.stringify([{ name: "Strass" }]),
  service: { name: "Pose Nail Art Niveau 2" },
  paymentMode: "DEPOSIT",
  depositCents: 1000,
  refundedCents: 0,
};
const rules = ["Acompte : Un acompte de 50 % est demandé pour réserver. Il est déduit du prix final.", "Retards : 10 min de retard : +5 €. 15 min : +10 €."];

export const SAMPLES: Record<string, { label: string; render: () => { subject: string; html: string } }> = {
  recue: { label: "Réservation reçue", render: () => T.bookingReceived(c, b) },
  confirmation: { label: "Confirmation (adresse)", render: () => T.bookingConfirmed(c, b, { privateAddress: "12 rue Exemple, 69009 Lyon", areaLabel: "La Duchère, Lyon 9", accessInfo: "Bâtiment B, 3e étage, code 1234", instagram: "nailsbyxo69" }, new Date(Date.now() + 2 * 86400000), rules) },
  rappel: { label: "Rappel + confirmer", render: () => T.reminder(c, b, "La Duchère, Lyon 9") },
  nudge: { label: "Relance confirmation", render: () => T.confirmNudge(c, b) },
  merci: { label: "Merci + avis", render: () => T.thanks(c, "https://g.page/r/exemple") },
  relance1: { label: "Relance 1", render: () => T.relance(1, c, "") },
  relance2: { label: "Relance 2", render: () => T.relance(2, c, "") },
  relance3: { label: "Relance 3 · Tu nous manques", render: () => T.relance(3, c, "un petit cadeau de 5 € sur ta prochaine pose") },
  anniv30: { label: "Anniversaire J-30", render: () => T.birthday(30, c, "Strass offerts sur ta pose d'anniversaire") },
  anniv15: { label: "Anniversaire J-15", render: () => T.birthday(15, c, "Strass offerts sur ta pose d'anniversaire") },
  anniv5: { label: "Anniversaire J-5", render: () => T.birthday(5, c, "Strass offerts sur ta pose d'anniversaire") },
  bienvenue: { label: "Bienvenue", render: () => T.welcome(c, "5 € offerts sur ta prochaine pose") },
  profil: { label: "Compléter le profil", render: () => T.profileNudge(c) },
  motdepasse: { label: "Mot de passe oublié", render: () => T.passwordReset(c, "https://exemple") },
  absence: { label: "Absence", render: () => T.noShow(c, b) },
  annulation: { label: "Annulation (par la cliente)", render: () => T.cancelled(c, b, "CLIENT") },
  annulationAdmin: { label: "Annulation (de ma part, remboursée)", render: () => T.cancelled(c, { ...b, refundedCents: 1000 }, "ADMIN") },
  remboursement: { label: "Remboursement", render: () => T.refunded(c, b, 1000, "manual") },
  remboursementRetard: { label: "Remboursement (paiement trop tard)", render: () => T.refunded(c, b, 1000, "late") },
};
