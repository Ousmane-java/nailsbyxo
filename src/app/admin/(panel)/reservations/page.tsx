import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { fmtDateTime } from "@/lib/time";
import type { Prisma } from "@prisma/client";
import { statusBadge } from "@/components/admin/status";
import RowLink from "@/components/admin/RowLink";


const VIEWS = [
  ["a-venir", "À venir"],
  ["a-confirmer", "À confirmer"],
  ["venue", "Venue pas confirmée"],
  ["a-cloturer", "À clôturer"],
  ["passes", "Passés"],
  ["annules", "Annulés"],
] as const;

export default async function ReservationsPage({ searchParams }: PageProps<"/admin/reservations">) {
  const sp = await searchParams;
  const view = typeof sp.vue === "string" ? sp.vue : "a-venir";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const now = new Date();
  const where: Prisma.BookingWhereInput = {
    a_confirmer: { status: "AWAITING" },
    a_venir: { status: { in: ["AWAITING", "CONFIRMED"] }, startsAt: { gte: now } },
    venue: { status: "CONFIRMED", startsAt: { gte: now }, clientConfirmedAt: null },
    a_cloturer: { status: "CONFIRMED", endsAt: { lt: now } },
    passes: { status: { in: ["COMPLETED", "NO_SHOW"] } },
    annules: { status: "CANCELLED", cancelledBy: { not: "SYSTEM" } },
  }[view.replace("-", "_") as "a_venir"] ?? {};
  if (q) where.client = { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] };

  const bookings = await db.booking.findMany({
    where,
    include: { client: true, service: true },
    orderBy: { startsAt: view === "a-venir" ? "asc" : "desc" },
    take: 200,
  });

  return (
    <div>
      <PageHead title="Réservations" actions={<Link href="/admin/reservations/nouvelle" className="btn btn-primary btn-sm">+ Ajouter un RDV</Link>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {VIEWS.map(([k, l]) => (
          <Link key={k} href={`/admin/reservations?vue=${k}`} className={`rounded-full border px-4 py-1.5 text-sm ${view === k ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-ivory"}`}>{l}</Link>
        ))}
        <form className="ml-auto">
          <input type="hidden" name="vue" value={view} />
          <input name="q" defaultValue={q} placeholder="Rechercher une cliente…" className="field !py-1.5 text-sm" />
        </form>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-soft">
            <tr className="border-b border-line"><th className="p-4">Date</th><th>Cliente</th><th>Prestation</th><th>Total</th><th>Payé en ligne</th><th>Statut</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bookings.map((b) => {
              const [label, cls] = statusBadge(b);
              return (
                <RowLink key={b.id} href={`/admin/reservations/${b.id}`}>
                  <td className="p-4 font-medium first-letter:uppercase">{fmtDateTime(b.startsAt)}</td>
                  <td>{b.client.firstName} {b.client.lastName}{b.client.passwordHash && <span title="A un espace" className="ml-1 text-cherry">♥</span>}</td>
                  <td>{b.service.name}</td>
                  <td>{euros(b.totalCents)}</td>
                  <td>{euros(b.paidOnlineCents)}</td>
                  <td className="pr-4"><span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs ${cls}`}>{label}</span></td>
                </RowLink>
              );
            })}
            {bookings.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-soft">Rien ici.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
