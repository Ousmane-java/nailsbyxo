export const STATUS_LABEL: Record<string, [string, string]> = {
  PENDING_PAYMENT: ["Paiement en attente", "bg-cream text-soft"],
  AWAITING: ["À confirmer", "bg-gold text-ivory"],
  CONFIRMED: ["Confirmé · venue à confirmer", "border border-bordeaux text-bordeaux"],
  COMPLETED: ["Terminé", "bg-blush text-bordeaux"],
  CANCELLED: ["Annulé", "bg-cream text-soft line-through"],
  NO_SHOW: ["Absente", "bg-ink text-ivory"],
};

/** Statut affiché : un RDV réservé dont la cliente a confirmé la venue passe en "Venue confirmée". */
export function statusBadge(b: { status: string; clientConfirmedAt: Date | null }): [string, string] {
  if (b.status === "CONFIRMED" && b.clientConfirmedAt) return ["Venue confirmée ✓", "bg-bordeaux text-ivory"];
  return STATUS_LABEL[b.status] ?? [b.status, "bg-cream"];
}
