import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { addDays, fmtTime, fmtLong, parisToUtc, todayParis } from "@/lib/time";

export default async function Dashboard() {
  const today = todayParis();
  const dayStart = parisToUtc(today, "00:00");
  const dayEnd = parisToUtc(addDays(today, 1), "00:00");
  const monthStart = parisToUtc(`${today.slice(0, 8)}01`, "00:00");
  const now = new Date();

  const [todayB, upcoming, monthDone, monthOnline, optIns, accounts, clients, noShows, finished, unconfirmed] = await Promise.all([
    db.booking.findMany({ where: { startsAt: { gte: dayStart, lt: dayEnd }, status: { in: ["AWAITING", "CONFIRMED", "COMPLETED", "NO_SHOW"] } }, include: { client: true, service: true }, orderBy: { startsAt: "asc" } }),
    db.booking.count({ where: { status: { in: ["AWAITING", "CONFIRMED"] }, startsAt: { gt: now } } }),
    db.booking.findMany({ where: { status: "COMPLETED", startsAt: { gte: monthStart } }, select: { totalCents: true, lateFeeCents: true } }),
    // Encaissé en ligne ce mois : tous les paiements reçus (acomptes gardés après annulation compris), moins les remboursements
    db.booking.aggregate({ where: { paidOnlineCents: { gt: 0 }, createdAt: { gte: monthStart } }, _sum: { paidOnlineCents: true, refundedCents: true } }),
    db.client.count({ where: { marketingOptIn: true } }),
    db.client.count({ where: { passwordHash: { not: null } } }),
    db.client.count(),
    db.booking.count({ where: { status: "NO_SHOW" } }),
    db.booking.count({ where: { status: { in: ["COMPLETED", "NO_SHOW"] } } }),
    db.booking.findMany({ where: { status: "CONFIRMED", clientConfirmedAt: null, startsAt: { gt: now, lt: new Date(now.getTime() + 48 * 3600000) } }, include: { client: true } }),
  ]);
  const revenue = monthDone.reduce((s, b) => s + b.totalCents + b.lateFeeCents, 0);
  const [toClose, awaiting] = await Promise.all([
    db.booking.count({ where: { status: "CONFIRMED", endsAt: { lt: now } } }),
    db.booking.count({ where: { status: "AWAITING" } }),
  ]);

  const stats = [
    ["CA du mois (terminés)", euros(revenue)],
    ["Encaissé en ligne ce mois", euros((monthOnline._sum.paidOnlineCents ?? 0) - (monthOnline._sum.refundedCents ?? 0))],
    ["RDV à venir", String(upcoming)],
    ["Taux d'absence", finished ? `${Math.round((noShows / finished) * 100)} %` : "—"],
    ["Clientes", String(clients)],
    ["Avec un espace", String(accounts)],
    ["Abonnées marketing", String(optIns)],
  ];

  return (
    <div>
      <PageHead title="Bonjour 🍒" sub={`${fmtLong(now)} — voici ta journée`} actions={<Link href="/admin/reservations/nouvelle" className="btn btn-primary btn-sm">+ Ajouter un RDV</Link>} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {stats.map(([k, v]) => (
          <div key={k} className="card p-4">
            <div className="text-xs text-soft">{k}</div>
            <div className="mt-1 font-display text-3xl text-bordeaux">{v}</div>
          </div>
        ))}
      </div>

      {(toClose > 0 || unconfirmed.length > 0 || awaiting > 0) && (
        <div className="mt-6 space-y-2">
          {awaiting > 0 && (
            <Link href="/admin/reservations?vue=a-confirmer" className="block rounded-2xl bg-gold px-5 py-3 text-sm text-ivory">
              {awaiting} nouvelle{awaiting > 1 ? "s" : ""} réservation{awaiting > 1 ? "s" : ""} à confirmer →
            </Link>
          )}
          {toClose > 0 && (
            <Link href="/admin/reservations?vue=a-cloturer" className="block rounded-2xl bg-blush px-5 py-3 text-sm text-bordeaux">
              {toClose} rendez-vous passé{toClose > 1 ? "s" : ""} à clôturer (terminé / absente) →
            </Link>
          )}
          {unconfirmed.length > 0 && (
            <div className="rounded-2xl border border-line bg-ivory px-5 py-3 text-sm">
              Pas encore confirmé (48h) : {unconfirmed.map((b) => `${b.client.firstName} (${fmtTime(b.startsAt)})`).join(", ")}
            </div>
          )}
        </div>
      )}

      <h2 className="eyebrow mb-3 mt-10 text-cherry">Aujourd&apos;hui</h2>
      <div className="card divide-y divide-line">
        {todayB.length === 0 && <p className="p-5 text-sm text-soft">Aucun rendez-vous aujourd&apos;hui.</p>}
        {todayB.map((b) => (
          <Link key={b.id} href={`/admin/reservations/${b.id}`} className="flex items-center gap-5 p-5 hover:bg-cream">
            <div className="font-display text-3xl text-bordeaux">{fmtTime(b.startsAt)}</div>
            <div className="flex-1">
              <div className="font-medium">{b.client.firstName} {b.client.lastName}</div>
              <div className="text-sm text-soft">{b.service.name} · reste {euros(b.totalCents - b.paidOnlineCents)}</div>
            </div>
            <span className="text-xs text-soft">{b.clientConfirmedAt ? "✓ confirmée" : "non confirmée"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
