import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/time";
import type { Prisma } from "@prisma/client";

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filtre = typeof sp.filtre === "string" ? sp.filtre : "";
  const where: Prisma.ClientWhereInput = {
    ...(q ? { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q, mode: "insensitive" } }] } : {}),
    ...(filtre === "compte" ? { passwordHash: { not: null } } : {}),
    ...(filtre === "marketing" ? { marketingOptIn: true } : {}),
  };
  const clients = await db.client.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { _count: { select: { bookings: { where: { status: "COMPLETED" } } } } },
  });

  return (
    <div>
      <PageHead title="Clientes" sub={`${clients.length} fiche(s)`} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[["", "Toutes"], ["compte", "Avec espace ♥"], ["marketing", "Abonnées marketing"]].map(([k, l]) => (
          <Link key={k} href={`/admin/clientes${k ? `?filtre=${k}` : ""}`} className={`rounded-full border px-4 py-1.5 text-sm ${filtre === k ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-ivory"}`}>{l}</Link>
        ))}
        <form className="ml-auto"><input name="q" defaultValue={q} placeholder="Nom, e-mail, téléphone…" className="field !py-1.5 text-sm" /></form>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-soft">
            <tr className="border-b border-line"><th className="p-4">Cliente</th><th>Contact</th><th>Visites</th><th>Espace</th><th>Marketing</th><th>Anniversaire</th><th>Depuis</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {clients.map((c) => (
              <tr key={c.id} className="hover:bg-cream">
                <td className="p-4"><Link href={`/admin/clientes/${c.id}`} className="font-medium hover:text-bordeaux">{c.firstName} {c.lastName}</Link></td>
                <td><div>{c.email}</div><div className="text-xs text-soft">{c.phone}</div></td>
                <td>{c._count.bookings}</td>
                <td>{c.passwordHash ? <span className="text-cherry">♥ oui</span> : "—"}</td>
                <td>{c.marketingOptIn ? "✓" : "—"}</td>
                <td>{c.birthdayDay ? `${c.birthdayDay}/${c.birthdayMonth}` : "—"}</td>
                <td>{fmtDate(c.createdAt, { day: "numeric", month: "short", year: "2-digit" })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
