import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/AdminShell";
import { Save } from "@/components/admin/ui";
import { statusBadge } from "@/components/admin/status";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { rewardText } from "@/lib/booking-rules";
import { fmtDateTime, MONTHS } from "@/lib/time";
import { giftReward, saveClientNotes } from "../../../actions";

export default async function ClientDetail({ params }: PageProps<"/admin/clientes/[id]">) {
  const { id } = await params;
  const c = await db.client.findUnique({
    where: { id },
    include: {
      bookings: { include: { service: true }, orderBy: { startsAt: "desc" } },
      rewards: { orderBy: { createdAt: "desc" } },
      emails: { orderBy: { createdAt: "desc" }, take: 40 },
      referredBy: true,
      referrals: true,
    },
  });
  if (!c) notFound();
  const spent = c.bookings.filter((b) => b.status === "COMPLETED").reduce((s, b) => s + b.totalCents + b.lateFeeCents, 0);

  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title={`${c.firstName} ${c.lastName}`} sub={`${c.email} · ${c.phone || "pas de téléphone"}${c.instagram ? ` · ${c.instagram}` : ""}`} />

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Espace", c.passwordHash ? "♥ Oui" : "Non"],
          ["Visites", String(c.bookings.filter((b) => b.status === "COMPLETED").length)],
          ["Dépensé", euros(spent)],
          ["Absences", String(c.bookings.filter((b) => b.status === "NO_SHOW").length)],
        ].map(([k, v]) => (
          <div key={k} className="card p-4"><div className="text-xs text-soft">{k}</div><div className="font-display text-2xl text-bordeaux">{v}</div></div>
        ))}
      </div>

      <div className="card p-6 text-sm">
        <div className="label">Consentement marketing (preuve RGPD)</div>
        {c.marketingOptIn
          ? `✓ Accepté le ${c.marketingOptInAt ? fmtDateTime(c.marketingOptInAt) : "—"}`
          : c.marketingOptOutAt
            ? `Désinscrite le ${fmtDateTime(c.marketingOptOutAt)}`
            : "Jamais accepté — ne reçoit que les e-mails liés à ses rendez-vous"}
        <div className="mt-2 text-soft">
          Code parrainage : {c.referralCode}
          {c.referredBy && <> · Parrainée par <Link className="underline" href={`/admin/clientes/${c.referredBy.id}`}>{c.referredBy.firstName}</Link></>}
          {c.referrals.length > 0 && <> · A parrainé : {c.referrals.map((r) => r.firstName).join(", ")}</>}
        </div>
      </div>

      <form action={saveClientNotes.bind(null, c.id)} className="card grid gap-4 p-6 sm:grid-cols-2">
        <label className="block"><span className="label">Téléphone</span><input name="phone" defaultValue={c.phone} className="field" /></label>
        <div>
          <span className="label">Anniversaire</span>
          <div className="grid grid-cols-2 gap-2">
            <select name="birthdayDay" defaultValue={c.birthdayDay ?? ""} className="field"><option value="">Jour</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
            <select name="birthdayMonth" defaultValue={c.birthdayMonth ?? ""} className="field"><option value="">Mois</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </div>
        </div>
        <label className="block"><span className="label">Préférences (forme d&apos;ongles, courbure de cils…)</span><input name="nailShape" defaultValue={c.nailShape} className="field" /></label>
        <label className="block"><span className="label">Allergies</span><input name="allergies" defaultValue={c.allergies} className="field" /></label>
        <label className="block sm:col-span-2"><span className="label">Notes privées</span><textarea name="adminNotes" defaultValue={c.adminNotes} className="field min-h-24" /></label>
        <div><Save /></div>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <div className="label">Rendez-vous</div>
          <ul className="divide-y divide-line text-sm">
            {c.bookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/admin/reservations/${b.id}`} className="hover:text-bordeaux first-letter:uppercase">{fmtDateTime(b.startsAt)} · {b.service.name}</Link>
                <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${statusBadge(b)[1]}`}>{statusBadge(b)[0]}</span>
              </li>
            ))}
            {c.bookings.length === 0 && <li className="py-2 text-soft">Aucun</li>}
          </ul>
        </div>
        <div className="card p-6">
          <div className="label">Cadeaux</div>
          <ul className="space-y-1 text-sm">
            {c.rewards.map((r) => (
              <li key={r.id} className={r.usedAt ? "text-soft line-through" : ""}>
                {rewardText(r)} · {r.label} · jusqu&apos;au {fmtDateTime(r.validUntil).split(" à")[0]}
              </li>
            ))}
            {c.rewards.length === 0 && <li className="text-soft">Aucun</li>}
          </ul>
          {c.passwordHash ? (
            <form action={giftReward.bind(null, c.id)} className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
              <input name="label" placeholder="Petit cadeau" className="field col-span-2 !py-1.5" />
              <input name="amount" placeholder="Montant €" className="field !py-1.5" />
              <input name="percent" placeholder="ou %" className="field !py-1.5" />
              <input name="days" placeholder="Valable (jours)" defaultValue="60" className="field !py-1.5" />
              <Save>Offrir</Save>
            </form>
          ) : (
            <p className="mt-4 text-xs text-soft">Les cadeaux s&apos;appliquent aux clientes avec un espace.</p>
          )}
        </div>
      </div>

      <div className="card p-6">
        <div className="label">E-mails</div>
        <ul className="space-y-1 text-sm">
          {c.emails.map((e) => <li key={e.id}>{fmtDateTime(e.createdAt)} — {e.subject} <span className="text-xs text-soft">({e.kind})</span></li>)}
          {c.emails.length === 0 && <li className="text-soft">Aucun</li>}
        </ul>
      </div>
    </div>
  );
}
