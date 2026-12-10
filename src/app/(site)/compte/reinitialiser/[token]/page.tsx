import { getLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { ResetForm } from "../../forms";

export async function generateMetadata() {
  return { title: tr(await getLang())("Nouveau mot de passe", "New password") };
}

export default async function ReinitialiserPage({ params }: PageProps<"/compte/reinitialiser/[token]">) {
  const { token } = await params;
  const t = tr(await getLang());
  return (
    <div className="mx-auto max-w-md px-4 pb-24 pt-32 sm:pt-40">
      <div className="text-center">
        <div className="eyebrow text-cherry">{t("Mon espace Élite", "My Élite account")}</div>
        <h1 className="mt-3 font-display text-5xl">
          {t("Nouveau", "New")} <span className="font-signature text-bordeaux">{t("mot de passe", "password")}</span>
        </h1>
      </div>
      <div className="card mt-10 p-8"><ResetForm token={token} /></div>
    </div>
  );
}
