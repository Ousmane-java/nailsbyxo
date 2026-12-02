import Link from "next/link";
import { redirect } from "next/navigation";
import { getClient } from "@/lib/session";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";
import { WelcomeForm } from "../forms";

export async function generateMetadata() {
  return { title: tr(await getLang())("Complète ton profil", "Complete your profile") };
}

// Écran affiché juste après la création du compte.
export default async function BienvenuePage() {
  const [client, lang] = await Promise.all([getClient(), getLang()]);
  const t = tr(lang);
  if (!client) redirect(lp(lang, "/compte"));
  return (
    <div className="mx-auto max-w-lg px-4 pb-24 pt-32 sm:pt-40">
      <div className="text-center">
        <div className="eyebrow text-cherry">{t("Ton espace est créé", "Your account is ready")}</div>
        <h1 className="mt-3 font-display text-5xl">
          {t("Complète ton", "Complete your")} <span className="font-signature text-bordeaux">{t("profil", "profile")}</span> 💋
        </h1>
        <p className="mt-4 text-soft">{t("Renseigne ton anniversaire et reçois un cadeau chaque année 🎁", "Add your birthday and get a gift every year 🎁")}</p>
      </div>
      <div data-reveal="up" className="card mt-10 p-8">
        <WelcomeForm p={client} />
      </div>
      <div className="mt-6 text-center">
        <Link href={lp(lang, "/compte")} className="text-sm uppercase tracking-[0.14em] text-soft hover:text-bordeaux">{t("Plus tard", "Later")}</Link>
      </div>
    </div>
  );
}
