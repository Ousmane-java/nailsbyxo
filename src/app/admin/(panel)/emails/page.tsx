import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/time";

// Journal des e-mails : tout ce que le site a envoyé (ou préparé tant que Resend n'est pas branché).
// Les e-mails partent automatiquement ; leurs réglages sont dans Réglages → E-mails automatiques.

const KIND: Record<string, string> = {
  RECEIVED: "Réservation reçue",
  CONFIRMATION: "Confirmation",
  REMINDER: "Rappel « je confirme ma venue »",
  CONFIRM_NUDGE: "Relance de confirmation",
  THANKS: "Merci + avis",
  CANCELLED: "Annulation",
  NO_SHOW: "Absence",
  REFUND: "Remboursement",
  WELCOME: "Bienvenue",
  PROFILE: "Compléter son profil",
  LOYALTY: "Carte fidélité",
  REFERRAL: "Parrainage",
  COMEBACK: "Cadeau « tu nous manques »",
  RELANCE_1: "Relance 1",
  RELANCE_2: "Relance 2",
  RELANCE_3: "Relance 3 · cadeau",
  PASSWORD_RESET: "Mot de passe oublié (cliente)",
  ADMIN_NEW: "Alerte · nouvelle réservation",
  ADMIN_VENUE: "Alerte · venue confirmée",
  ADMIN_UNCONFIRMED: "Alerte · pas de confirmation",
  ADMIN_RESET: "Alerte · mot de passe admin",
  MANUAL: "Envoyé à la main",
};
const label = (kind: string) => KIND[kind] ?? (kind.startsWith("BIRTHDAY") ? "Anniversaire" : kind);

const GROUPS: { id: string; label: string; where: Prisma.EmailLogWhereInput }[] = [
  { id: "", label: "Tous", where: {} },
  { id: "rdv", label: "Rendez-vous", where: { kind: { in: ["RECEIVED", "CONFIRMATION", "REMINDER", "CONFIRM_NUDGE", "THANKS"] } } },
  { id: "annulation", label: "Annulations & remboursements", where: { kind: { in: ["CANCELLED", "NO_SHOW", "REFUND"] } } },
  { id: "fidelite", label: "Fidélité & relances", where: { OR: [{ kind: { in: ["WELCOME", "PROFILE", "LOYALTY", "REFERRAL", "COMEBACK"] } }, { kind: { startsWith: "RELANCE" } }, { kind: { startsWith: "BIRTHDAY" } }] } },
  { id: "alertes", label: "Alertes pour le salon", where: { kind: { startsWith: "ADMIN" } } },
];

const PER_PAGE = 50;

export default async function EmailsJournal({ searchParams }: PageProps<"/admin/emails">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const group = GROUPS.find((g) => g.id === one(sp.type)) ?? GROUPS[0];
  const q = one(sp.q).trim();
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.EmailLogWhereInput = {
    AND: [
      group.where,
      q
        ? {
            OR: [
              { to: { contains: q, mode: "insensitive" } },
              { subject: { contains: q, mode: "insensitive" } },
              { client: { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }] } },
            ],
          }
        : {},
    ],
  };
  const [logs, total, failed] = await Promise.all([
    db.emailLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PER_PAGE,
      skip: (page - 1) * PER_PAGE,
      select: { id: true, kind: true, to: true, subject: true, status: true, createdAt: true, clientId: true, bookingId: true, client: { select: { firstName: true, lastName: true } } },
    }),
    db.emailLog.count({ where }),
    db.emailLog.count({ where: { status: "FAILED" } }),
  ]);
  const resend = !!process.env.RESEND_API_KEY;
  const href = (p: Record<string, string | number>) => {
    const params = new URLSearchParams();
    const all = { type: group.id, q, ...p };
    for (const [k, v] of Object.entries(all)) if (v && !(k === "page" && Number(v) === 1)) params.set(k, String(v));
    const s = params.toString();
    return `/admin/emails${s ? `?${s}` : ""}`;
  };

  return (
    <div className="max-w-5xl space-y-6">
      <PageHead
        title="Journal des e-mails"
        sub="Les e-mails partent tout seuls au bon moment. Ici, tu retrouves tout ce qui a été envoyé. Les délais se règlent dans Réglages → E-mails automatiques."
        actions={<Link href="/admin/reglages#emails" className="btn btn-ghost btn-sm">Réglages des e-mails</Link>}
      />

      {!resend && (
        <p className="rounded-2xl border border-dashed border-gold/60 bg-ivory px-5 py-4 text-sm">
          <strong className="font-medium">Resend n&apos;est pas encore branché</strong> : les e-mails sont préparés et rangés ici (« prêt »), mais ne partent pas encore. Ils partiront automatiquement une fois Resend branché.
        </p>
      )}
      {failed > 0 && <p className="rounded-2xl bg-blush px-5 py-3 text-sm text-bordeaux">{failed} e-mail(s) en échec : ouvre-les pour voir pourquoi.</p>}

      <div className="flex flex-wrap items-center gap-2">
        {GROUPS.map((g) => (
          <Link key={g.id} href={href({ type: g.id, page: 1 })} className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${g.id === group.id ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-ivory hover:border-bordeaux"}`}>
            {g.label}
          </Link>
        ))}
        <form className="ml-auto flex gap-2" action="/admin/emails">
          {group.id && <input type="hidden" name="type" value={group.id} />}
          <input name="q" defaultValue={q} placeholder="Cliente, e-mail ou sujet" className="field !w-56 !py-1.5 text-sm" />
          <button className="btn btn-ghost btn-sm">Chercher</button>
        </form>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-soft">
              <th className="p-3 pl-6 font-normal">Date</th>
              <th className="p-3 font-normal">Destinataire</th>
              <th className="p-3 font-normal">E-mail</th>
              <th className="p-3 font-normal">Rendez-vous</th>
              <th className="p-3 pr-6 font-normal">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {logs.map((l) => {
              const name = l.client ? `${l.client.firstName} ${l.client.lastName}`.trim() : "";
              return (
                <tr key={l.id} className="hover:bg-cream">
                  <td className="whitespace-nowrap p-3 pl-6 text-soft first-letter:uppercase">{fmtDateTime(l.createdAt)}</td>
                  <td className="p-3">
                    {l.kind.startsWith("ADMIN") ? (
                      <span className="text-soft">Toi</span>
                    ) : l.clientId ? (
                      <Link href={`/admin/clientes/${l.clientId}`} className="hover:text-bordeaux">{name || l.to}</Link>
                    ) : (
                      l.to
                    )}
                  </td>
                  <td className="p-3">
                    <Link href={`/admin/emails/${l.id}`} className="hover:text-bordeaux">
                      <span className="block font-medium">{label(l.kind)}</span>
                      <span className="block text-xs text-soft">{l.subject}</span>
                    </Link>
                  </td>
                  <td className="p-3">{l.bookingId ? <Link href={`/admin/reservations/${l.bookingId}`} className="text-xs underline hover:text-bordeaux">Voir</Link> : <span className="text-soft">—</span>}</td>
                  <td className="whitespace-nowrap p-3 pr-6 text-xs">
                    {l.status === "SENT" ? "envoyé ✓" : l.status === "FAILED" ? <span className="text-cherry">échec</span> : <span className="text-soft">prêt · pas encore envoyé</span>}
                  </td>
                </tr>
              );
            })}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-soft">Aucun e-mail{group.id || q ? " avec ces filtres" : " pour l'instant"}.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {total > PER_PAGE && (
        <div className="flex items-center justify-between text-sm text-soft">
          <span>
            {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, total)} sur {total}
          </span>
          <span className="flex gap-3">
            {page > 1 && <Link href={href({ page: page - 1 })} className="underline">← Plus récents</Link>}
            {page * PER_PAGE < total && <Link href={href({ page: page + 1 })} className="underline">Plus anciens →</Link>}
          </span>
        </div>
      )}
    </div>
  );
}
