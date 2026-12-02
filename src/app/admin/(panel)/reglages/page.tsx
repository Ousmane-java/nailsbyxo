import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { Save } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import { saveLegal } from "../../actions";
import PasswordForm from "./PasswordForm";
import TranslateAll from "./TranslateAll";
import { translationEnabled } from "@/lib/translate";

export default async function ReglagesPage() {
  const [admin, legal] = await Promise.all([requireAdmin(), getSetting("legal")]);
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

      <div className="card p-6">
        <h2 className="font-display text-2xl">Mon accès</h2>
        <PasswordForm email={admin.email} />
      </div>
    </div>
  );
}
