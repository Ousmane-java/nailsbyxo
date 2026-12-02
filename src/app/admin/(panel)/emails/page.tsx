import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { Save, Toggle } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { fmtDateTime } from "@/lib/time";
import { saveEmailSettings } from "../../actions";
import RunNow from "./RunNow";
import { SAMPLES } from "./samples";

export default async function EmailsAdmin() {
  const [m, logs, optIns] = await Promise.all([
    getSetting("email"),
    db.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
    db.client.count({ where: { marketingOptIn: true } }),
  ]);
  const resend = !!process.env.RESEND_API_KEY;

  return (
    <div className="max-w-5xl space-y-8">
      <PageHead title="E-mails automatiques" sub={`${optIns} abonnée(s) marketing.`} actions={<RunNow />} />

      {!resend && (
        <div className="rounded-2xl border border-dashed border-gold/60 bg-ivory px-5 py-4 text-sm">
          <strong className="font-medium">Resend n&apos;est pas encore branché</strong> : les e-mails sont générés et visibles ci-dessous (aperçu), mais pas envoyés.
        </div>
      )}

      <div className="card p-6">
        <h2 className="font-display text-2xl">Modèles</h2>
        <p className="mt-1 text-sm text-soft">Clique pour voir le rendu.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(SAMPLES).map(([k, v]) => (
            <Link key={k} href={`/admin/emails/apercu/${k}`} className="rounded-full border border-line bg-cream px-4 py-1.5 text-sm hover:border-bordeaux">{v.label}</Link>
          ))}
        </div>
      </div>

      <form action={saveEmailSettings} className="card grid gap-5 p-6 sm:grid-cols-2">
        <h2 className="font-display text-2xl sm:col-span-2">Réglages</h2>
        <div className="sm:col-span-2 text-xs uppercase tracking-wider text-cherry">Rendez-vous (toutes les clientes)</div>
        <label className="block"><span className="label">Rappel « Je confirme ma venue » (heures avant)</span><input name="reminderHours" type="number" defaultValue={m.reminderHours} className="field" /></label>
        <label className="block"><span className="label">Relance si pas de réponse (heures après le rappel)</span><input name="confirmNudgeHours" type="number" defaultValue={m.confirmNudgeHours} className="field" /></label>
        <div className="sm:col-span-2">
          <span className="label">Rappels envoyés seulement entre</span>
          <div className="flex items-center gap-2">
            <input type="time" name="sendFrom" defaultValue={m.sendFrom} className="field !w-36" /> et
            <input type="time" name="sendUntil" defaultValue={m.sendUntil} className="field !w-36" />
          </div>
          <p className="mt-1 text-xs text-soft">Jamais la nuit. Réservation tardive (ex. à 17h pour le lendemain 16h) : le rappel part le matin du rendez-vous à {m.sendFrom.replace(":", "h")}. Rendez-vous le jour même : pas de rappel.</p>
        </div>
        <div className="sm:col-span-2"><Toggle name="thanksEnabled" label="Merci + avis quand la pose est terminée" defaultChecked={m.thanksEnabled} /></div>

        <div className="sm:col-span-2 mt-2 text-xs uppercase tracking-wider text-cherry">Marketing (uniquement les abonnées)</div>
        <div className="sm:col-span-2"><Toggle name="relanceEnabled" label="Les 3 relances après rendez-vous" defaultChecked={m.relanceEnabled} /></div>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <label className="block"><span className="label">Relance 1 (J+)</span><input name="relance1Days" type="number" defaultValue={m.relance1Days} className="field" /></label>
          <label className="block"><span className="label">Relance 2 (J+)</span><input name="relance2Days" type="number" defaultValue={m.relance2Days} className="field" /></label>
          <label className="block"><span className="label">Relance 3 (J+)</span><input name="relance3Days" type="number" defaultValue={m.relance3Days} className="field" /></label>
        </div>
        <label className="block"><span className="label">Cadeau relance 3 (texte · {"{montant}"} = la valeur ci-contre)</span><input name="relance3Label" defaultValue={m.relance3Label} className="field" /></label>
        <label className="block"><span className="label">Valeur du cadeau relance 3 (€)</span><input name="relance3" defaultValue={m.relance3Cents / 100} className="field" /></label>
        <label className="block"><span className="label">E-mails anniversaire (jours avant, séparés par des virgules)</span><input name="birthdayEmailDays" defaultValue={m.birthdayEmailDays.join(", ")} className="field" /></label>
        <label className="block"><span className="label">Rappel « complète ton profil » (jours après inscription)</span><input name="profileNudgeDays" type="number" defaultValue={m.profileNudgeDays} className="field" /></label>
        <p className="text-xs text-soft sm:col-span-2">Dès qu&apos;une cliente reprend rendez-vous, les relances et les e-mails anniversaire s&apos;arrêtent.</p>
        <div className="sm:col-span-2"><Save /></div>
      </form>

      <div className="card overflow-x-auto">
        <div className="p-6 pb-2"><h2 className="font-display text-2xl">Journal</h2></div>
        <table className="w-full min-w-[640px] text-sm">
          <tbody className="divide-y divide-line">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-cream">
                <td className="p-3 pl-6 text-soft first-letter:uppercase">{fmtDateTime(l.createdAt)}</td>
                <td>{l.to}</td>
                <td><Link href={`/admin/emails/${l.id}`} className="hover:text-bordeaux">{l.subject}</Link></td>
                <td className="pr-6 text-xs">{l.status === "PREVIEW" ? "aperçu" : l.status === "SENT" ? "envoyé ✓" : <span className="text-cherry">échec</span>}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td className="p-6 text-soft">Aucun e-mail pour l&apos;instant.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
