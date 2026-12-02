import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { addDays, fmtTime, parisParts, parisToUtc, todayParis, weekdayOf, WEEKDAYS } from "@/lib/time";

export default async function AgendaPage({ searchParams }: PageProps<"/admin/agenda">) {
  const sp = await searchParams;
  const base = typeof sp.semaine === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.semaine) ? sp.semaine : todayParis();
  const monday = addDays(base, -((weekdayOf(base) + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const start = parisToUtc(monday, "00:00");
  const end = parisToUtc(addDays(monday, 7), "00:00");

  const [bookings, offs, workdays] = await Promise.all([
    db.booking.findMany({
      where: { startsAt: { gte: start, lt: end }, status: { in: ["AWAITING", "CONFIRMED", "COMPLETED", "NO_SHOW", "PENDING_PAYMENT"] } },
      include: { client: true, service: true },
      orderBy: { startsAt: "asc" },
    }),
    db.timeOff.findMany({ where: { startsAt: { lt: end }, endsAt: { gt: start } } }),
    db.workDay.findMany(),
  ]);
  const wd = new Map(workdays.map((w) => [w.weekday, w]));
  const today = todayParis();
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div>
      <PageHead
        title="Agenda"
        sub={`Semaine du ${fmt(monday)} au ${fmt(addDays(monday, 6))}`}
        actions={
          <div className="flex gap-2">
            <Link href={`/admin/agenda?semaine=${addDays(monday, -7)}`} className="btn btn-ghost btn-sm">←</Link>
            <Link href="/admin/agenda" className="btn btn-ghost btn-sm">Aujourd&apos;hui</Link>
            <Link href={`/admin/agenda?semaine=${addDays(monday, 7)}`} className="btn btn-ghost btn-sm">→</Link>
          </div>
        }
      />
      <div className="grid gap-3 md:grid-cols-7">
        {days.map((d) => {
          const w = wd.get(weekdayOf(d));
          const dayB = bookings.filter((b) => parisParts(b.startsAt).date === d);
          const dayStart = parisToUtc(d, "00:00");
          const dayEnd = parisToUtc(addDays(d, 1), "00:00");
          const dayOff = offs.filter((o) => o.startsAt < dayEnd && o.endsAt > dayStart);
          return (
            <div key={d} className={`card min-h-40 p-3 ${d === today ? "ring-2 ring-bordeaux" : ""} ${!w?.isOpen ? "opacity-60" : ""}`}>
              <div className="flex items-baseline justify-between">
                <div className="font-display text-xl">{WEEKDAYS[weekdayOf(d)].slice(0, 3)} {fmt(d)}</div>
              </div>
              <div className="mb-2 text-[0.7rem] text-soft">{w?.isOpen ? `${w.openTime}–${w.closeTime}` : "Fermé"}</div>
              <div className="space-y-2">
                {dayOff.map((o) => (
                  <div key={o.id} className="rounded-xl bg-ink/80 px-2 py-1.5 text-xs text-ivory">
                    Bloqué {o.reason && `· ${o.reason}`}
                  </div>
                ))}
                {dayB.map((b) => (
                  <Link key={b.id} href={`/admin/reservations/${b.id}`} className={`block rounded-xl px-2 py-1.5 text-xs transition-transform hover:-translate-y-0.5 ${b.status === "PENDING_PAYMENT" ? "border border-dashed border-line bg-cream text-soft" : b.status === "AWAITING" ? "bg-gold text-ivory" : b.status === "CONFIRMED" ? "bg-bordeaux text-ivory" : "bg-blush text-bordeaux"}`}>
                    <div className="font-medium">{fmtTime(b.startsAt)}–{fmtTime(b.endsAt)}</div>
                    <div>{b.client.firstName} · {b.service.name}</div>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-soft">Or : à confirmer · Bordeaux : confirmé · Rose : terminé/absente · Pointillés : paiement en cours · Noir : créneau bloqué.</p>
    </div>
  );
}
