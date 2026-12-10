import Link from "next/link";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";
import { ForgotForm } from "../forms";

export async function generateMetadata() {
  return { title: tr(await getLang())("Mot de passe oublié", "Forgot password") };
}

export default async function MotDePasseOubliePage() {
  const lang = await getLang();
  const t = tr(lang);
  return (
    <div className="mx-auto max-w-md px-4 pb-24 pt-32 sm:pt-40">
      <div className="text-center">
        <div className="eyebrow text-cherry">{t("Mon espace Élite", "My Élite account")}</div>
        <h1 className="mt-3 font-display text-5xl">
          {t("Mot de passe", "Forgot your")} <span className="font-signature text-bordeaux">{t("oublié", "password")}</span>
        </h1>
        <p className="mt-4 text-soft">{t("Indique ton e-mail : on t'envoie un lien pour en choisir un nouveau.", "Enter your e-mail: we'll send you a link to choose a new one.")}</p>
      </div>
      <div className="card mt-10 p-8"><ForgotForm /></div>
      <div className="mt-6 text-center">
        <Link href={lp(lang, "/compte")} className="text-sm uppercase tracking-[0.14em] text-soft hover:text-bordeaux">← {t("Retour à la connexion", "Back to sign in")}</Link>
      </div>
    </div>
  );
}
