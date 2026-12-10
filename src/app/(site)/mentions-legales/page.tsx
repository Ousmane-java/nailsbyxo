import Link from "next/link";
import LegalPage, { V as VBase } from "@/components/site/LegalPage";
import { DEFAULTS, getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await getLang())("Mentions légales", "Legal notice") };
}

export default async function MentionsLegales() {
  const [legal, site, lang] = await Promise.all([getSetting("legal"), getSetting("site"), getLang()]);
  const t = tr(lang);
  const en = lang === "en";
  const V = (v: string) => <VBase v={v} en={en} />;
  const mail = legal.contactEmail ? <a href={`mailto:${legal.contactEmail}`}>{legal.contactEmail}</a> : V("");
  return (
    <LegalPage
      current="/mentions-legales"
      eyebrow={t("Informations légales", "Legal information")}
      title={t("Mentions", "Legal")}
      script={t("légales", "notice")}
      updatedAt={legal.updatedAt}
      intro={<p>{t(`Qui se cache derrière ${site.brandName}, et qui fait tourner ce site.`, `Who is behind ${site.brandName}, and who runs this website.`)}</p>}
      sections={[
        {
          id: "editeur",
          title: t("Éditrice du site", "Website publisher"),
          body: (
            <ul>
              <li><strong>{t("Nom commercial", "Trading name")} :</strong> {site.brandName}</li>
              <li><strong>{t("Entrepreneuse", "Business owner")} :</strong> {V(legal.ownerName)}</li>
              <li><strong>{t("Statut", "Legal status")} :</strong> {V(legal.legalStatus)}{en && legal.legalStatus === DEFAULTS.legal.legalStatus ? " (French sole trader)" : ""}</li>
              <li><strong>SIRET :</strong> {V(legal.siret)}</li>
              <li><strong>{t("Adresse", "Address")} :</strong> {V(legal.legalAddress)}</li>
              <li><strong>E-mail :</strong> {mail}</li>
              {legal.contactPhone && <li><strong>{t("Téléphone", "Phone")} :</strong> {legal.contactPhone}</li>}
              <li><strong>{t("TVA", "VAT")} :</strong> {en && legal.vatNote === DEFAULTS.legal.vatNote ? "VAT not applicable, article 293 B of the French General Tax Code" : V(legal.vatNote)}</li>
              {legal.insurance && <li><strong>{t("Assurance professionnelle", "Professional insurance")} :</strong> {legal.insurance}</li>}
              <li><strong>{t("Directrice de la publication", "Publication director")} :</strong> {V(legal.ownerName)}</li>
            </ul>
          ),
        },
        {
          id: "hebergeur",
          title: t("Hébergement", "Hosting"),
          body: (
            <p>
              {t("Le site est hébergé par", "The website is hosted by")} <strong>{V(legal.hostName)}</strong>, {V(legal.hostAddress)}.
            </p>
          ),
        },
        {
          id: "realisation",
          title: t("Conception", "Design"),
          body: <p>{t("Site conçu et réalisé par ", "Website designed and built by ")}<a href="https://www.wincomconsulting.com/" target="_blank" rel="noopener">Wincom Consulting</a>.</p>,
        },
        {
          id: "propriete",
          title: t("Propriété intellectuelle", "Intellectual property"),
          body: (
            <>
              <p>
                {t(
                  `Les photos, vidéos, textes, logos et créations de nail art présentés sur ce site appartiennent à ${site.brandName}, sauf mention contraire. Toute reproduction, même partielle, sans autorisation écrite est interdite.`,
                  `The photos, videos, texts, logos and nail art designs on this website belong to ${site.brandName}, unless stated otherwise. Any reproduction, even partial, without written permission is prohibited.`,
                )}
              </p>
              <p>{t(`Tu veux partager une de nos créations ? Avec plaisir, en identifiant @${site.instagram}.`, `Want to share one of our designs? With pleasure, just tag @${site.instagram}.`)}</p>
            </>
          ),
        },
        {
          id: "donnees",
          title: t("Données personnelles et cookies", "Personal data and cookies"),
          body: (
            <p>
              {t("Tout est expliqué dans la ", "Everything is explained in the ")}
              <Link href={lp(lang, "/confidentialite")}>{t("politique de confidentialité", "privacy policy")}</Link>
              {t(
                ". Ce site n'utilise ni publicité ni mesure d'audience : seuls les cookies nécessaires à la connexion à ton espace sont déposés.",
                ". This website uses no advertising and no analytics: only the cookies needed to sign in to your account are set.",
              )}
            </p>
          ),
        },
        {
          id: "contact",
          title: t("Nous contacter", "Contact us"),
          body: (
            <p>
              {t("Une question sur le site ? Écris-nous à ", "A question about the website? Write to us at ")}
              {mail}
              {t(" ou sur Instagram ", " or on Instagram ")}
              <a href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer">@{site.instagram}</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
