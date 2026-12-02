import { PageHead } from "@/components/admin/AdminShell";
import { Confirm, Save, Toggle } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { bookingHorizon } from "@/lib/slots";
import { fmtDateTime, todayParis, WEEKDAYS } from "@/lib/time";
import { addTimeOff, deleteTimeOff, saveBookingRules, saveWeek } from "../../actions";

export default async function PlanningPage() {
  const [days, offs, rules, horizon] = await Promise.all([
    db.workDay.findMany({ orderBy: { weekday: "asc" } }),
    db.timeOff.findMany({ where: { endsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" } }),
    getSetting("booking"),
    bookingHorizon(),
  ]);
  const order = [1, 2, 3, 4, 5, 6, 0];
  const byDay = new Map(days.map((d) => [d.weekday, d]));
  const today = todayParis();

  return (
    <div className="max-w-5xl space-y-8">
      <PageHead
        title="Planning & dispos"
        sub={`Les clientes voient tous les créneaux libres jusqu'au ${new Date(`${horizon.to}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}. Tout changement ici est visible tout de suite sur le site.`}
      />

      <form action={saveWeek} className="card p-6">
        <h2 className="font-display text-2xl">Horaires de la semaine</h2>
        <p className="mt-1 text-sm text-soft">
          Pour une soirée qui finit après minuit, mets simplement la fermeture à 02:00. La majoration s&apos;applique aux rendez-vous qui commencent à partir de l&apos;heure indiquée.
        </p>
        <div className="mt-5 space-y-3">
          {order.map((d) => {
            const w = byDay.get(d);
            return (
              <div key={d} className="grid gap-3 rounded-2xl border border-line bg-cream/50 p-4 sm:grid-cols-2 2xl:grid-cols-[150px_1fr_1fr_1.3fr] 2xl:items-end">
                <div className="sm:col-span-2 2xl:col-span-1 2xl:pb-2"><Toggle name={`open-${d}`} label={WEEKDAYS[d]} defaultChecked={w?.isOpen} /></div>
                <div>
                  <span className="label">Ouverture → fermeture</span>
                  <div className="flex items-center gap-2">
                    <input type="time" name={`start-${d}`} defaultValue={w?.openTime ?? "10:00"} className="field min-w-0 !py-1.5" />
                    →
                    <input type="time" name={`end-${d}`} defaultValue={w?.closeTime ?? "19:00"} className="field min-w-0 !py-1.5" />
                  </div>
                </div>
                <div>
                  <span className="label">Pause (facultatif)</span>
                  <div className="flex items-center gap-2">
                    <input type="time" name={`bstart-${d}`} defaultValue={w?.breakStart ?? ""} className="field min-w-0 !py-1.5" />
                    –
                    <input type="time" name={`bend-${d}`} defaultValue={w?.breakEnd ?? ""} className="field min-w-0 !py-1.5" />
                  </div>
                </div>
                <div>
                  <span className="label">Majoration soirée (facultatif)</span>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="shrink-0 text-soft">dès</span>
                    <input type="time" name={`sfrom-${d}`} defaultValue={w?.surchargeFrom ?? ""} className="field min-w-0 !py-1.5" />
                    <span className="shrink-0 text-soft">+</span>
                    <input name={`samount-${d}`} defaultValue={w?.surchargeCents ? w.surchargeCents / 100 : ""} placeholder="€" className="field min-w-0 !w-20 shrink-0 !py-1.5" />
                    <span className="text-soft">€</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <Save className="mt-5" />
      </form>

      <form action={saveBookingRules} className="card grid gap-5 p-6 sm:grid-cols-2">
        <h2 className="font-display text-2xl sm:col-span-2">Réservation & acompte</h2>
        <label className="block"><span className="label">Réservable jusqu&apos;à (jours à l&apos;avance)</span><input name="bookingWindowDays" type="number" min={1} defaultValue={rules.bookingWindowDays} className="field" /></label>
        <label className="block"><span className="label">Délai minimum avant un RDV (heures)</span><input name="minNoticeHours" type="number" defaultValue={rules.minNoticeHours} className="field" /></label>
        <label className="block">
          <span className="label">Créneaux proposés toutes les</span>
          <select name="slotStepMin" defaultValue={rules.slotStepMin} className="field">
            <option value={30}>30 minutes</option>
            <option value={60}>1 heure</option>
            <option value={90}>1h30</option>
            <option value={120}>2 heures</option>
          </select>
        </label>
        <div />
        <label className="block">
          <span className="label">Type d&apos;acompte</span>
          <select name="depositType" defaultValue={rules.depositType} className="field">
            <option value="percent">Pourcentage du total</option>
            <option value="fixed">Montant fixe</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="label">Pourcentage (%)</span><input name="depositPercent" type="number" min={0} max={100} defaultValue={rules.depositPercent} className="field" /></label>
          <label className="block"><span className="label">ou montant fixe (€)</span><input name="deposit" defaultValue={rules.depositCents / 100} className="field" /></label>
        </div>
        <div className="space-y-3 sm:col-span-2">
          <Toggle name="allowDeposit" label="La cliente peut payer l'acompte" defaultChecked={rules.allowDeposit} />
          <Toggle name="allowFull" label="La cliente peut payer la totalité" defaultChecked={rules.allowFull} />
        </div>
        <div className="sm:col-span-2"><Save /></div>
      </form>

      <div className="card p-6">
        <h2 className="font-display text-2xl">Fermetures & créneaux bloqués</h2>
        <p className="mt-1 text-sm text-soft">Vacances, jour off, rendez-vous perso : ces dates disparaissent du calendrier des clientes.</p>
        <form action={addTimeOff} className="mt-4 grid gap-3 sm:grid-cols-6">
          <label className="block sm:col-span-2"><span className="label">Du</span><input type="date" name="startDate" defaultValue={today} required className="field" /></label>
          <label className="block"><span className="label">à</span><input type="time" name="startTime" className="field" /></label>
          <label className="block sm:col-span-2"><span className="label">Au</span><input type="date" name="endDate" className="field" /></label>
          <label className="block"><span className="label">à</span><input type="time" name="endTime" className="field" /></label>
          <label className="block sm:col-span-4"><span className="label">Motif (privé)</span><input name="reason" placeholder="Vacances, formation…" className="field" /></label>
          <div className="flex items-end gap-4 sm:col-span-2">
            <Toggle name="allDay" label="Journées entières" defaultChecked />
            <Save>Bloquer</Save>
          </div>
        </form>
        <ul className="mt-6 divide-y divide-line text-sm">
          {offs.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-3">
              <span>{fmtDateTime(o.startsAt)} → {fmtDateTime(o.endsAt)} {o.reason && <span className="text-soft">· {o.reason}</span>}</span>
              <form action={deleteTimeOff.bind(null, o.id)}><Confirm message="Débloquer cette période ?">Supprimer</Confirm></form>
            </li>
          ))}
          {offs.length === 0 && <li className="py-3 text-soft">Aucune période bloquée.</li>}
        </ul>
      </div>
    </div>
  );
}
