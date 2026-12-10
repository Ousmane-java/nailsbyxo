import LegalPage, { V as VBase } from "@/components/site/LegalPage";
import { getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await getLang())("Politique de confidentialité", "Privacy policy") };
}

export default async function Confidentialite() {
  const [legal, site, lang] = await Promise.all([getSetting("legal"), getSetting("site"), getLang()]);
  const t = tr(lang);
  const en = lang === "en";
  const V = (v: string) => <VBase v={v} en={en} />;
  const mail = legal.contactEmail ? <a href={`mailto:${legal.contactEmail}`}>{legal.contactEmail}</a> : V("");

  return (
    <LegalPage
      current="/confidentialite"
      eyebrow={t("Politique de confidentialité", "Privacy policy")}
      title={t("Tes données,", "Your data,")}
      script={t("en sécurité", "kept safe")}
      updatedAt={legal.updatedAt}
      intro={
        <p>
          {t(
            "On collecte le strict nécessaire pour gérer tes rendez-vous. On ne vend rien et on ne partage rien à des fins publicitaires.",
            "We only collect what's needed to manage your appointments. We sell nothing and share nothing for advertising.",
          )}
        </p>
      }
      sections={[
        {
          id: "responsable",
          title: t("Qui s'occupe de tes données", "Who looks after your data"),
          body: (
            <p>
              {V(legal.ownerName)}, {t("pour", "for")} {site.brandName} (SIRET {V(legal.siret)}), {V(legal.legalAddress)}. Contact : {mail}.
            </p>
          ),
        },
        {
          id: "donnees",
          title: t("Ce qu'on collecte", "What we collect"),
          body: (
            <ul>
              <li>
                <strong>{t("Pour réserver :", "To book:")}</strong>{" "}
                {t(
                  "prénom, nom, e-mail, téléphone, Instagram (facultatif), la prestation choisie et, si tu en ajoutes une, ta photo d'inspiration.",
                  "first name, last name, e-mail, phone, Instagram (optional), the service you choose and, if you add one, your inspiration photo.",
                )}
              </li>
              <li>
                <strong>{t("Si tu crées ton espace :", "If you create an account:")}</strong>{" "}
                {t("ton mot de passe (chiffré, on ne peut pas le lire) et, si tu le donnes, ton jour d'anniversaire.", "your password (encrypted, we can't read it) and, if you give it, your birthday.")}
              </li>
              <li>
                <strong>{t("Au fil de tes visites :", "Over your visits:")}</strong>{" "}
                {t(
                  "l'historique de tes rendez-vous, tes paiements, tes cadeaux fidélité et nos notes de suivi (par ex. une allergie que tu nous as signalée).",
                  "your appointment history, payments, loyalty gifts and our follow-up notes (e.g. an allergy you told us about).",
                )}
              </li>
              <li>
                <strong>{t("Paiement :", "Payment:")}</strong> {t("tes coordonnées bancaires sont saisies chez Stripe. On ne les voit jamais.", "your card details are entered with Stripe. We never see them.")}
              </li>
            </ul>
          ),
        },
        {
          id: "pourquoi",
          title: t("Pourquoi", "Why"),
          body: (
            <ul>
              <li>
                <strong>{t("Gérer ta réservation", "Managing your booking")}</strong>{" "}
                {t("(confirmation, rappel, paiement, suivi) : c'est nécessaire à la prestation que tu demandes.", "(confirmation, reminder, payment, follow-up): this is needed for the service you request.")}
              </li>
              <li>
                <strong>{t("Ta carte fidélité et tes cadeaux", "Your loyalty card and gifts")}</strong> {t(": c'est l'un des services de ton espace.", ": one of the services of your account.")}
              </li>
              <li>
                <strong>{t("Les dispos, promos et petites attentions par e-mail", "New slots, offers and little treats by e-mail")}</strong>{" "}
                {t(
                  ": uniquement si tu as coché la case. Tu peux te désinscrire en un clic en bas de chaque e-mail.",
                  ": only if you ticked the box. You can unsubscribe in one click at the bottom of every e-mail.",
                )}
              </li>
              <li>
                <strong>{t("Nos obligations comptables", "Our accounting obligations")}</strong> {t(": la loi nous oblige à garder les traces de paiement.", ": the law requires us to keep payment records.")}
              </li>
            </ul>
          ),
        },
        {
          id: "partage",
          title: t("Avec qui", "Who it's shared with"),
          body: (
            <>
              <p>
                {t(
                  "Seule l'équipe du salon a accès à ta fiche. Pour faire fonctionner le site, on utilise des prestataires qui ne peuvent utiliser tes données que pour ce service :",
                  "Only the salon team has access to your file. To run the website, we use providers who may only use your data for that service:",
                )}
              </p>
              <ul>
                <li><strong>{legal.hostName || t("Hébergeur", "Host")}</strong> {t(": hébergement du site et des données.", ": website and data hosting.")}</li>
                <li><strong>Stripe</strong> {t(": paiement en ligne sécurisé.", ": secure online payment.")}</li>
                <li><strong>Resend</strong> {t(": envoi des e-mails.", ": sending e-mails.")}</li>
              </ul>
              <p>
                {t(
                  "Certains de ces prestataires sont situés aux États-Unis. Les transferts sont encadrés par le Data Privacy Framework UE–États-Unis ou par les clauses contractuelles types de la Commission européenne.",
                  "Some of these providers are based in the United States. Transfers are covered by the EU–US Data Privacy Framework or the European Commission's standard contractual clauses.",
                )}
              </p>
            </>
          ),
        },
        {
          id: "duree",
          title: t("Combien de temps", "How long"),
          body: (
            <ul>
              <li><strong>{t("Ta fiche cliente et ton historique :", "Your client file and history:")}</strong> {t("3 ans après ton dernier rendez-vous.", "3 years after your last appointment.")}</li>
              <li><strong>{t("Ton espace :", "Your account:")}</strong> {t("tant que tu l'utilises, puis 3 ans après ta dernière connexion ou ton dernier rendez-vous.", "as long as you use it, then 3 years after your last sign-in or appointment.")}</li>
              <li><strong>{t("Les e-mails promo :", "Promotional e-mails:")}</strong> {t("jusqu'à ta désinscription, et au plus 3 ans après ton dernier contact.", "until you unsubscribe, and at most 3 years after your last contact.")}</li>
              <li><strong>{t("Les traces de paiement :", "Payment records:")}</strong> {t("10 ans, comme l'exige la loi.", "10 years, as required by law.")}</li>
            </ul>
          ),
        },
        {
          id: "droits",
          title: t("Tes droits", "Your rights"),
          body: (
            <>
              <p>
                {t(
                  "Tu peux à tout moment consulter, corriger ou supprimer tes données, t'opposer à leur utilisation, en demander une copie ou retirer ton accord pour les e-mails promo. Tu modifies déjà toi-même tes infos dans ton espace. Pour le reste, écris-nous à ",
                  "You can access, correct or delete your data at any time, object to its use, ask for a copy or withdraw your consent to promotional e-mails. You can already edit your details yourself in your account. For anything else, write to us at ",
                )}
                {mail}
                {t(" : on répond sous un mois.", ": we reply within one month.")}
              </p>
              <p>
                {t("Si tu penses que tes droits ne sont pas respectés, tu peux saisir la CNIL (", "If you believe your rights aren't respected, you can complain to the CNIL, the French data protection authority (")}
                <a href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noreferrer">cnil.fr</a>).
              </p>
            </>
          ),
        },
        {
          id: "cookies",
          title: "Cookies",
          body: (
            <>
              <p>
                {t(
                  "Pas de publicité, pas de mesure d'audience, pas de pistage : c'est pour ça qu'il n'y a pas de bandeau cookies. Seul le nécessaire est utilisé :",
                  "No advertising, no analytics, no tracking: that's why there's no cookie banner. Only what's necessary is used:",
                )}
              </p>
              <ul>
                <li>
                  <strong>{t("Connexion à ton espace", "Signing in to your account")}</strong>{" "}
                  {t(": un cookie qui te garde connectée 30 jours, déposé seulement si tu te connectes.", ": a cookie that keeps you signed in for 30 days, set only if you sign in.")}
                </li>
                <li>
                  <strong>{t("Confort de navigation", "Browsing comfort")}</strong>{" "}
                  {t(
                    ": le navigateur retient, le temps de ta visite, que tu as déjà vu l'animation d'accueil ou fermé une annonce.",
                    ": your browser remembers, for the length of your visit, that you've already seen the intro animation or closed an announcement.",
                  )}
                </li>
                <li>
                  <strong>{t("Paiement", "Payment")}</strong>{" "}
                  {t(": sur la page de paiement, Stripe dépose les cookies nécessaires à la sécurité de la transaction.", ": on the payment page, Stripe sets the cookies needed to secure the transaction.")}
                </li>
              </ul>
            </>
          ),
        },
      ]}
    />
  );
}
