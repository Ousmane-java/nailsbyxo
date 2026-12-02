import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { todayParis } from "@/lib/time";
import ManualForm from "./ManualForm";

// Pour les rendez-vous pris en DM ou par téléphone.
export default async function NewBooking() {
  const services = await db.service.findMany({ where: { active: true }, orderBy: [{ category: { position: "asc" } }, { position: "asc" }] });
  return (
    <div className="max-w-3xl">
      <PageHead title="Ajouter un rendez-vous" sub="Pour une réservation prise en DM ou par téléphone. La cliente reçoit l'e-mail de confirmation." />
      <ManualForm services={services.map((s) => ({ id: s.id, name: s.name, price: s.priceCents / 100, duration: s.durationMin }))} today={todayParis()} />
    </div>
  );
}
