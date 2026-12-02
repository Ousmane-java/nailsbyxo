import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { Save, Toggle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import { saveEmailSettings, saveLegal } from "../../actions";
import PasswordForm from "./PasswordForm";
import TranslateAll from "./TranslateAll";
import { translationEnabled } from "@/lib/translate";

export default async function ReglagesPage() {
  const [admin, legal, m, site] = await Promise.all([requireAdmin(), getSetting("legal"), getSetting("email"), getSetting("site")]);
  const checks = [
    [`Paiement en ligne (Stripe${process.env.STRIPE_SECRET_KEY?.startsWith("sk_test") ? ", mode TEST" : ""})`, !!process.env.STRIPE_SECRET_KEY],
    ["Confirmation des paiements par Stripe (STRIPE_WEBHOOK_SECRET)", !!process.env.STRIPE_WEBHOOK_SECRET],
    ["Base de données et photos (Supabase)", !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY)],
    ["Envoi des e-mails (Resend)", !!process.env.RESEND_API_KEY],
    ["Envois automatiques planifiés (CRON_SECRET)", !!process.env.CRON_SECRET],
    ["Traduction anglaise automatique (ANTHROPIC_API_KEY)", translationEnabled()],
  ] as const;
  const missing = (
    [
      ["Nom et prénom", legal.ownerName],
      ["SIRET", legal.siret],
      ["Adresse de l'entreprise", legal.legalAddress],
      ["E-mail de contact", legal.contactEmail],
      ["Médiateur de la consommation", legal.mediatorName],
    ] as const
  ).filter(([, v]) => !v).map(([k]) => k);

  const field = (name: keyof typeof legal, label: string, hint?: string) => (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} defaultValue={legal[name]} className="field" />
      {hint && <span className="mt-1 block text-xs text-soft">{hint}</span>}
    </label>
  );

  return (
    <div className="max-w-3xl space-y-8">
      <PageHead title="Réglages" />
      <div className="card p-6">
        <h2 className="font-display text-2xl">Connexions</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {checks.map(([k, ok]) => (
            <li key={k} className="flex items-center justify-between">
              {k}
              <span className={ok ? "text-bordeaux" : "text-soft"}>{ok ? "✓ branché" : "à brancher plus tard"}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card space-y-3 p-6">
        <h2 className="font-display text-2xl">Version anglaise du site</h2>
        <p className="text-sm text-soft">
          Tu écris tout en français. Chaque texte enregistré est traduit automatiquement pour la version anglaise (/en). Ce bouton rattrape d&apos;un coup les textes
          pas encore traduits (par exemple après avoir branché la clé).
        </p>
        <TranslateAll enabled={translationEnabled()} />
      </div>

      <form action={saveLegal} className="card space-y-5 p-6">
        <div>
          <h2 className="font-display text-2xl">Infos légales</h2>
          <p className="mt-1 text-sm text-soft">
            Elles remplissent automatiquement les pages{" "}
            <Link href="/mentions-legales" target="_blank" className="underline underline-offset-4">Mentions légales</Link>,{" "}
            <Link href="/cgv" target="_blank" className="underline underline-offset-4">CGV</Link> et{" "}
            <Link href="/confidentialite" target="_blank" className="underline underline-offset-4">Confidentialité</Link>.
          </p>
          {missing.length > 0 && (
            <p className="mt-3 rounded-2xl border border-cherry/30 bg-cherry/5 px-4 py-3 text-sm text-cherry">
              Obligatoire avant la mise en ligne : {missing.join(", ")}.
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("ownerName", "Nom et prénom")}
          {field("legalStatus", "Statut")}
          {field("siret", "SIRET")}
          {field("vatNote", "Mention TVA")}
          <div className="sm:col-span-2">{field("legalAddress", "Adresse de l'entreprise", "Adresse déclarée au SIRET. Elle est publique : une adresse de domiciliation est possible.")}</div>
          {field("contactEmail", "E-mail de contact (public)")}
          {field("contactPhone", "Téléphone (facultatif)")}
          <div className="sm:col-span-2">{field("insurance", "Assurance RC pro (facultatif)", "Ex. : AXA, contrat n° …")}</div>
          {field("mediatorName", "Médiateur de la consommation", "Obligatoire : adhésion à un médiateur agréé (quelques dizaines d'€ par an).")}
          {field("mediatorUrl", "Site du médiateur")}
          {field("hostName", "Hébergeur du site")}
          {field("hostAddress", "Adresse de l'hébergeur")}
        </div>
        <label className="block">
          <span className="label">Report et annulation par la cliente</span>
          <textarea name="cancelPolicy" defaultValue={legal.cancelPolicy} rows={3} className="field" />
          <span className="mt-1 block text-xs text-soft">Repris dans les CGV, article « Report et annulation ».</span>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-soft">Dernière mise à jour : {new Date(`${legal.updatedAt}T12:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" })}</span>
          <Save />
        </div>
      </form>

      {/* E-mails automatiques : ils partent tout seuls ; ici, seulement l'adresse des alertes et les délais */}
      <form id="emails" action={saveEmailSettings} className="card scroll-mt-24 space-y-6 p-6">
        <div>
          <h2 className="font-display text-2xl">E-mails automatiques</h2>
          <p className="mt-1 text-sm text-soft">
            Ils partent tout seuls au bon moment. Tout ce qui est envoyé est dans le{" "}
            <Link href="/admin/emails" className="underline">journal des e-mails</Link>.
          </p>
        </div>

        <label className="block">
          <span className="label">Ton e-mail pour recevoir les alertes</span>
          <input name="adminEmail" type="email" defaultValue={site.adminEmail} placeholder="ton@email.fr" className="field" />
          <span className="mt-1 block text-xs text-soft">Nouvelle réservation à confirmer, venue confirmée, cliente qui n&apos;a pas confirmé…</span>
        </label>

        <div className="space-y-4 border-t border-line pt-5">
          <div className="text-xs uppercase tracking-wider text-cherry">Rendez-vous</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Rappel « Je confirme ma venue »</span>
              <span className="flex items-center gap-2"><input name="reminderHours" type="number" min={1} defaultValue={m.reminderHours} className="field !w-24" /> heures avant le rendez-vous</span>
            </label>
            <label className="block">
              <span className="label">Relance si elle ne confirme pas</span>
              <span className="flex items-center gap-2"><input name="confirmNudgeHours" type="number" min={1} defaultValue={m.confirmNudgeHours} className="field !w-24" /> heures après le rappel</span>
            </label>
          </div>
          <div>
            <span className="label">Jamais la nuit : rappels envoyés entre</span>
            <div className="flex items-center gap-2">
              <input type="time" name="sendFrom" defaultValue={m.sendFrom} className="field !w-36" /> et
              <input type="time" name="sendUntil" defaultValue={m.sendUntil} className="field !w-36" />
            </div>
            <p className="mt-1 text-xs text-soft">Si la cliente a déjà confirmé sa venue, aucun rappel ne part.</p>
          </div>
          <Toggle name="thanksEnabled" label="E-mail « merci + avis Google » quand la pose est terminée" defaultChecked={m.thanksEnabled} />
        </div>

        <div className="space-y-4 border-t border-line pt-5">
          <div className="text-xs uppercase tracking-wider text-cherry">Fidélité (seulement les clientes abonnées)</div>
          <Toggle name="relanceEnabled" label="Relancer les clientes qui ne reviennent pas" defaultChecked={m.relanceEnabled} />
          <div className="grid grid-cols-3 gap-3">
            <label className="block"><span className="label">1re relance</span><span className="flex items-center gap-2"><input name="relance1Days" type="number" min={1} defaultValue={m.relance1Days} className="field" /> j</span></label>
            <label className="block"><span className="label">2e relance</span><span className="flex items-center gap-2"><input name="relance2Days" type="number" min={1} defaultValue={m.relance2Days} className="field" /> j</span></label>
            <label className="block"><span className="label">3e, avec cadeau</span><span className="flex items-center gap-2"><input name="relance3Days" type="number" min={1} defaultValue={m.relance3Days} className="field" /> j</span></label>
          </div>
          <p className="-mt-2 text-xs text-soft">Jours après sa dernière pose. Dès qu&apos;elle reprend rendez-vous, les relances s&apos;arrêtent.</p>
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <label className="block"><span className="label">Cadeau de la 3e relance ({"{montant}"} = la valeur)</span><input name="relance3Label" defaultValue={m.relance3Label} className="field" /></label>
            <label className="block"><span className="label">Valeur (€)</span><input name="relance3" defaultValue={m.relance3Cents / 100} className="field" /></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">E-mails d&apos;anniversaire (jours avant)</span><input name="birthdayEmailDays" defaultValue={m.birthdayEmailDays.join(", ")} className="field" /></label>
            <label className="block"><span className="label">« Complète ton profil » (jours après l&apos;inscription)</span><input name="profileNudgeDays" type="number" min={1} defaultValue={m.profileNudgeDays} className="field" /></label>
          </div>
        </div>
        <Save />
      </form>

      <div className="card p-6">
        <h2 className="font-display text-2xl">Mon accès</h2>
        <PasswordForm email={admin.email} />
      </div>
    </div>
  );
}
