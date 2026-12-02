import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await getLang())("Désinscription", "Unsubscribe") };
}

async function unsubscribe(token: string) {
  "use server";
  await db.client.updateMany({
    where: { unsubscribeToken: token, marketingOptIn: true },
    data: { marketingOptIn: false, marketingOptOutAt: new Date() },
  });
  revalidatePath(`/desinscription/${token}`);
  revalidatePath(`/en/desinscription/${token}`);
}

// Lien en bas de chaque e-mail marketing. Un bouton (et non un simple lien) évite
// les désinscriptions involontaires par les antivirus qui ouvrent les liens.
export default async function DesinscriptionPage({ params }: PageProps<"/desinscription/[token]">) {
  const { token } = await params;
  const [client, lang] = await Promise.all([db.client.findUnique({ where: { unsubscribeToken: token } }), getLang()]);
  if (!client) notFound();
  const t = tr(lang);
  return (
    <div className="mx-auto max-w-lg px-4 pb-24 pt-36 text-center sm:pt-44">
      {client.marketingOptIn ? (
        <>
          <h1 className="font-display text-5xl">{t("Tu vas nous manquer", "We'll miss you")}</h1>
          <p className="mt-4 text-soft">
            {t(
              "Tu ne recevras plus les dispos, promos et petites attentions. Les e-mails liés à tes rendez-vous continueront d'arriver.",
              "You won't receive new slots, offers and little treats anymore. E-mails about your appointments will still arrive.",
            )}
          </p>
          <form action={unsubscribe.bind(null, token)} className="mt-8">
            <button className="btn btn-primary">{t("Me désinscrire", "Unsubscribe")}</button>
          </form>
        </>
      ) : (
        <>
          <h1 className="font-display text-5xl">{t("C'est fait 🤍", "Done 🤍")}</h1>
          <p className="mt-4 text-soft">{t("Tu es désinscrite. Tu peux te réinscrire à tout moment depuis ton espace.", "You're unsubscribed. You can sign up again anytime from your account.")}</p>
          <Link href={lp(lang, "/")} className="btn btn-ghost mt-8">{t("Retour au site", "Back to the website")}</Link>
        </>
      )}
    </div>
  );
}
