import type { PromoCode } from "@prisma/client";
import { PageHead } from "@/components/admin/AdminShell";
import { Confirm, Save, Toggle } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { parisParts } from "@/lib/time";
import { promoText } from "@/lib/booking-rules";
import { promoUses } from "@/lib/promo";
import { SITE_URL } from "@/lib/email/layout";
import { announcePromo, deletePromo, savePromo } from "../../actions";
import { getSetting } from "@/lib/settings";
import Link from "next/link";

const ERRORS: Record<string, string> = {
  format: "Le code doit faire 3 à 30 caractères : lettres, chiffres, - ou _ (sans espace ni accent).",
  existe: "Ce code existe déjà.",
  valeur: "Indique une réduction (un pourcentage ou un montant).",
};

const day = (d: Date | null) => (d ? parisParts(d).date : "");
const frDate = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

function status(p: PromoCode, uses: number) {
  const today = parisParts(new Date()).date;
  if (!p.active) return { label: "Désactivé", cls: "bg-line text-soft" };
  if (p.endsAt && today > day(p.endsAt)) return { label: "Expiré", cls: "bg-line text-soft" };
  if (p.maxUses > 0 && uses >= p.maxUses) return { label: "Épuisé", cls: "bg-line text-soft" };
  if (p.startsAt && today < day(p.startsAt)) return { label: "Programmé", cls: "bg-cream text-bordeaux" };
  return { label: "Actif", cls: "bg-bordeaux text-ivory" };
}

function Fields({ p }: { p?: PromoCode }) {
  return (
    <div className="space-y-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block sm:col-span-2">
          <span className="label">Code (ce que la cliente tape)</span>
          <input name="code" required defaultValue={p?.code} placeholder="NOEL10" className="field uppercase tracking-wider" />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Mémo (pour toi, non affiché)</span>
          <input name="note" defaultValue={p?.note} placeholder="Instagram décembre" className="field" />
        </label>
        <label className="block">
          <span className="label">Type</span>
          <select name="type" defaultValue={p?.type ?? "percent"} className="field">
            <option value="percent">Pourcentage (%)</option>
            <option value="amount">Montant (€)</option>
          </select>
        </label>
        <label className="block"><span className="label">Réduction (%)</span><input name="percent" type="number" min={0} max={100} defaultValue={p?.percent || ""} placeholder="10" className="field" /></label>
        <label className="block"><span className="label">ou montant (€)</span><input name="amount" defaultValue={p?.amountCents ? p.amountCents / 100 : ""} placeholder="5" className="field" /></label>
        <label className="block"><span className="label">Max (€, pour un %)</span><input name="cap" defaultValue={p?.capCents ? p.capCents / 100 : ""} placeholder="—" className="field" /></label>
        <label className="block"><span className="label">Valable du</span><input name="startsAt" type="date" defaultValue={day(p?.startsAt ?? null)} className="field" /></label>
        <label className="block"><span className="label">au (inclus)</span><input name="endsAt" type="date" defaultValue={day(p?.endsAt ?? null)} className="field" /></label>
        <label className="block"><span className="label">Utilisations max (vide = illimité)</span><input name="maxUses" type="number" min={0} defaultValue={p?.maxUses || ""} placeholder="∞" className="field" /></label>
        <label className="block"><span className="label">Prestation minimum (€)</span><input name="minTotal" defaultValue={p?.minTotalCents ? p.minTotalCents / 100 : ""} placeholder="—" className="field" /></label>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Toggle name="active" label="Actif" defaultChecked={p?.active ?? true} />
        <Toggle name="onePerClient" label="Une seule fois par cliente" defaultChecked={p?.onePerClient ?? true} />
        <Toggle name="newClientsOnly" label="Réservé à une première visite" defaultChecked={p?.newClientsOnly ?? false} />
      </div>
    </div>
  );
}

export default async function CodesPromoAdmin({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const codes = await db.promoCode.findMany({ orderBy: { createdAt: "desc" } });
  const stats = await Promise.all(
    codes.map(async (p) => {
      const [uses, agg] = await Promise.all([
        promoUses(p.id),
        db.booking.aggregate({ where: { promoCodeId: p.id, status: { in: ["AWAITING", "CONFIRMED", "COMPLETED"] } }, _sum: { discountCents: true } }),
      ]);
      return { uses, given: agg._sum.discountCents ?? 0 };
    }),
  );
  // Annonces qui pointent vers un code (lien /reserver?code=…)
  const { items: annonces } = await getSetting("announcements");
  const announced = (code: string) => annonces.some((a) => a.active && a.linkUrl.toUpperCase().includes(`CODE=${code}`));
  const error = typeof sp.erreur === "string" ? ERRORS[sp.erreur] : "";

  return (
    <div className="max-w-4xl space-y-8">
      <PageHead
        title="Codes promo"
        sub="La cliente tape le code au moment de payer sa réservation. Un seul avantage par rendez-vous : si elle a aussi un cadeau, le plus intéressant pour elle est appliqué."
      />
      {error && <p className="rounded-2xl bg-blush px-5 py-3 text-sm text-bordeaux">{error}</p>}
      {sp.ok && !error && <p className="rounded-2xl bg-cream px-5 py-3 text-sm text-bordeaux">✓ Code enregistré : il fonctionne tout de suite sur le site.</p>}

      <form action={savePromo} className="card space-y-5 p-6">
        <h2 className="font-display text-2xl">Nouveau code</h2>
        <Fields />
        <Save>Créer le code</Save>
      </form>

      <div className="space-y-4">
        <h2 className="font-display text-2xl">Mes codes</h2>
        {codes.length === 0 && <p className="text-sm text-soft">Aucun code pour l&apos;instant.</p>}
        {codes.map((p, i) => {
          const st = status(p, stats[i].uses);
          const link = `${SITE_URL}/reserver?code=${p.code}`;
          return (
            <details key={p.id} className="card p-5">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2">
                <span className="font-display text-2xl tracking-wider">{p.code}</span>
                <span className="text-bordeaux">{promoText(p)}</span>
                <span className={`rounded-full px-3 py-0.5 text-xs ${st.cls}`}>{st.label}</span>
                {announced(p.code) && <span className="rounded-full bg-blush px-3 py-0.5 text-xs text-bordeaux">📣 Annoncé</span>}
                <span className="ml-auto text-sm text-soft">
                  {stats[i].uses}
                  {p.maxUses ? ` / ${p.maxUses}` : ""} utilisation{stats[i].uses > 1 ? "s" : ""}
                  {stats[i].given ? ` · ${euros(stats[i].given)} offerts` : ""}
                </span>
              </summary>
              <div className="mt-4 space-y-5 border-t border-line pt-4">
                <ul className="space-y-1 text-sm text-soft">
                  {p.note && <li>📝 {p.note}</li>}
                  <li>
                    {p.startsAt ? `Du ${frDate(p.startsAt)} ` : "Dès maintenant "}
                    {p.endsAt ? `au ${frDate(p.endsAt)}` : "sans date de fin"}
                    {p.minTotalCents ? ` · dès ${euros(p.minTotalCents)} de prestation` : ""}
                    {p.onePerClient ? " · une fois par cliente" : ""}
                    {p.newClientsOnly ? " · première visite seulement" : ""}
                  </li>
                  <li>
                    Lien qui pré-remplit le code : <span className="select-all break-all text-ink">{link}</span>
                  </li>
                </ul>
                <form action={savePromo} className="space-y-4">
                  <Fields p={p} />
                  <Save />
                </form>
                {announced(p.code) ? (
                  <p className="text-sm text-bordeaux">
                    ✓ Annoncé sur le site · <Link href="/admin/annonces" className="underline">voir l&apos;annonce</Link>
                  </p>
                ) : (
                  <form action={announcePromo.bind(null, p.id)}>
                    <Save>📣 Annoncer sur le site</Save>
                  </form>
                )}
                <form action={deletePromo.bind(null, p.id)}>
                  <Confirm message={stats[i].uses ? "Ce code a déjà servi : il sera désactivé (l'historique est gardé)." : "Supprimer ce code ?"}>
                    {stats[i].uses ? "Désactiver" : "Supprimer"}
                  </Confirm>
                </form>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
