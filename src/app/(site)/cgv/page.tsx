import Link from "next/link";
import LegalPage, { V as VBase } from "@/components/site/LegalPage";
import { DEFAULTS, getSetting } from "@/lib/settings";
import { euros } from "@/lib/money";
import { db } from "@/lib/db";
import { weekdays } from "@/lib/time";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { fillRule, fmtSlot } from "@/lib/booking-rules";

export async function generateMetadata() {
  return { title: tr(await getLang())("Conditions générales de vente", "Terms of sale") };
}

export default async function CGV() {
  const [legal, site, booking, evenings, lang] = await Promise.all([
    getSetting("legal"),
    getSetting("site"),
    getSetting("booking"),
    db.workDay.findMany({ where: { isOpen: true, surchargeCents: { gt: 0 }, surchargeFrom: { not: null } }, orderBy: { weekday: "asc" } }),
    getLang(),
  ]);
  const t = tr(lang);
  const en = lang === "en";
  const l = (p: string) => lp(lang, p);
  const eur = (c: number) => euros(c, lang);
  const V = (v: string) => <VBase v={v} en={en} />;
  const deposit =
    booking.depositType === "percent"
      ? t(`${booking.depositPercent} % du prix de la prestation`, `${booking.depositPercent}% of the service price`)
      : eur(booking.depositCents);
  const mail = legal.contactEmail ? <a href={`mailto:${legal.contactEmail}`}>{legal.contactEmail}</a> : V("");
  const vat = en && legal.vatNote === DEFAULTS.legal.vatNote ? "VAT not applicable, article 293 B of the French General Tax Code" : legal.vatNote || t("TVA non applicable", "VAT not applicable");

  return (
    <LegalPage
      current="/cgv"
      eyebrow={t("Conditions générales de vente", "Terms of sale")}
      title={t("Nos", "Our")}
      script={t("engagements", "promises")}
      updatedAt={legal.updatedAt}
      intro={<p>{t(`Les règles du jeu entre toi et ${site.brandName}, écrites simplement. En réservant, tu les acceptes.`, `The ground rules between you and ${site.brandName}, written simply. By booking, you accept them.`)}</p>}
      sections={[
        {
          id: "objet",
          title: t("Qui et quoi", "Who and what"),
          body: (
            <>
              <p>
                {t(
                  `Ces conditions s'appliquent à toutes les prestations d'onglerie réservées sur ce site ou directement auprès de ${site.brandName}, entreprise de `,
                  `These terms apply to all nail services booked on this website or directly with ${site.brandName}, a business run by `,
                )}
                {V(legal.ownerName)} ({V(legal.legalStatus)}, SIRET {V(legal.siret)}), {V(legal.legalAddress)}.
              </p>
              <p>
                {t(
                  `Les prestations sont réalisées à l'institut, ${site.areaLabel}.`,
                  `Services take place at the salon, ${pickEn(lang, site.areaLabel, site.areaLabelEn)}.`,
                )}
              </p>
            </>
          ),
        },
        {
          id: "prix",
          title: t("Prestations et prix", "Services and prices"),
          body: (
            <>
              <p>
                {t("Les prestations et leurs prix sont détaillés sur la page ", "Services and prices are listed on the ")}
                <Link href={l("/prestations")}>{t("Prestations & tarifs", "Services & prices")}</Link>
                {t(`. Les prix sont en euros, toutes taxes comprises (${vat}). Le prix retenu est celui affiché au moment de ta réservation, options comprises.`, ` page. Prices are in euros, all taxes included (${vat}). The price that applies is the one shown when you book, extras included.`)}
              </p>
              {evenings.length > 0 && (
                <p>
                  {t("Rendez-vous de soirée : ", "Evening appointments: ")}
                  {evenings.map((d, i) => (
                    <span key={d.weekday}>
                      {i > 0 && ", "}
                      {t(
                        `le ${weekdays(lang)[d.weekday].toLowerCase()} dès ${fmtSlot(d.surchargeFrom!)}, +${eur(d.surchargeCents)}`,
                        `${weekdays(lang)[d.weekday]} from ${fmtSlot(d.surchargeFrom!, "en")}, +${eur(d.surchargeCents)}`,
                      )}
                    </span>
                  ))}
                  {t(". Cette majoration est affichée avant le paiement.", ". This supplement is shown before payment.")}
                </p>
              )}
            </>
          ),
        },
        {
          id: "reservation",
          title: t("Réservation", "Booking"),
          body: (
            <ul>
              <li>
                {t(
                  `Tu choisis ta prestation et ton créneau en ligne, jusqu'à ${booking.bookingWindowDays} jours à l'avance et au moins ${booking.minNoticeHours} h avant.`,
                  `You choose your service and time online, up to ${booking.bookingWindowDays} days ahead and at least ${booking.minNoticeHours} hours before.`,
                )}
              </li>
              <li>{t("Tu reçois d'abord un e-mail « Réservation bien reçue ».", "You first receive a “Booking received” e-mail.")}</li>
              <li>{t("Ta réservation est définitive quand on la confirme : tu reçois alors l'e-mail de confirmation.", "Your booking is final once we confirm it: you then receive the confirmation e-mail.")}</li>
              <li>{t("Si on ne peut pas confirmer le créneau, ta réservation est annulée et ce que tu as payé t'est remboursé en totalité.", "If we can't confirm the slot, your booking is cancelled and everything you paid is refunded in full.")}</li>
            </ul>
          ),
        },
        {
          id: "paiement",
          title: t("Acompte et paiement", "Deposit and payment"),
          body: (
            <>
              <ul>
                {booking.allowDeposit && (
                  <li>
                    {t("Pour réserver, un acompte de ", "To book, a deposit of ")}
                    <strong>{deposit}</strong>
                    {t(" est demandé. Il est déduit du prix final.", " is required. It is deducted from the final price.")}
                  </li>
                )}
                {booking.allowFull && <li>{t("Tu peux aussi payer la totalité en ligne.", "You can also pay the full amount online.")}</li>}
                <li>{t("Le paiement en ligne est sécurisé par Stripe : on n'a jamais accès à tes coordonnées bancaires.", "Online payment is secured by Stripe: we never have access to your card details.")}</li>
                <li>{t("Le reste est réglé au salon, à la fin de la prestation, avec les éventuels frais de retard.", "The rest is paid at the salon, at the end of the service, along with any late fees.")}</li>
              </ul>
              <p>
                {t("Les sommes versées à la réservation sont un ", "Amounts paid when booking are a ")}
                <strong>{t("acompte", "deposit (“acompte”)")}</strong>
                {t(" (et non des arrhes) : elles confirment ton engagement pour le créneau réservé.", ", not “arrhes” under French law: they confirm your commitment to the booked slot.")}
              </p>
            </>
          ),
        },
        {
          id: "annulation",
          title: t("Report et annulation", "Rescheduling and cancellation"),
          body: (
            <>
              <p><strong>{t("De ton côté.", "On your side.")}</strong> {pickEn(lang, legal.cancelPolicy, legal.cancelPolicyEn)}</p>
              <p>
                <strong>{t("De notre côté.", "On our side.")}</strong>{" "}
                {t(
                  "Si on doit annuler (maladie, imprévu), on te prévient au plus vite et on te propose un autre créneau. Si aucun ne te convient, tout ce que tu as payé t'est remboursé.",
                  "If we have to cancel (illness, emergency), we'll let you know as soon as possible and offer another slot. If none suits you, everything you paid is refunded.",
                )}
              </p>
            </>
          ),
        },
        {
          id: "retractation",
          title: t("Droit de rétractation", "Right of withdrawal"),
          body: (
            <>
              <p>
                {t(
                  "Tu réserves à distance : tu disposes d'un délai de rétractation de 14 jours à partir de ta réservation (article L221-18 du Code de la consommation). Pour l'exercer, écris-nous à ",
                  "You book remotely: you have a 14-day withdrawal period from your booking (article L221-18 of the French Consumer Code). To use it, write to us at ",
                )}
                {mail}
                {t(" en indiquant ta réservation. Ce que tu as payé t'est remboursé sous 14 jours.", " mentioning your booking. What you paid is refunded within 14 days.")}
              </p>
              <p>
                {t(
                  "En choisissant un rendez-vous qui a lieu pendant ce délai, tu demandes expressément que la prestation soit réalisée à cette date (article L221-25). Une fois la prestation entièrement réalisée, tu ne peux plus te rétracter (article L221-28, 1°).",
                  "By choosing an appointment within this period, you expressly ask for the service to be performed on that date (article L221-25). Once the service has been fully performed, you can no longer withdraw (article L221-28, 1°).",
                )}
              </p>
            </>
          ),
        },
        {
          id: "regles",
          title: t("Règles du salon", "Studio policies"),
          body: (
            <>
              <p>
                {t("Ces règles font partie des présentes conditions. Tu les retrouves aussi sur la page ", "These policies are part of these terms. You can also find them on the ")}
                <Link href={l("/regles")}>{t("Infos & règles", "Info & policies")}</Link>
                {t(".", " page.")}
              </p>
              <ul>
                {booking.rules.map((r, i) => (
                  <li key={i}><strong>{pickEn(lang, r.title, r.titleEn)} :</strong> {fillRule(pickEn(lang, r.text, r.textEn), booking, lang)}</li>
                ))}
              </ul>
            </>
          ),
        },
        {
          id: "sante",
          title: t("Ta santé, ton confort", "Your health, your comfort"),
          body: (
            <ul>
              <li>{t("Préviens-nous avant ton rendez-vous de toute allergie, maladie de peau, des ongles ou des yeux, ou de tout traitement en cours.", "Let us know before your appointment about any allergy, skin, nail or eye condition, or any ongoing treatment.")}</li>
              <li>{t("Si l'état de tes ongles, de tes cils ou de ta peau ne permet pas la prestation dans de bonnes conditions, on peut te proposer une autre prestation ou reporter le rendez-vous.", "If your nails, lashes or skin aren't in a condition for the service, we may suggest another service or reschedule.")}</li>
              <li>{t("Après ta prestation, suis les conseils d'entretien donnés à l'institut. Les décollements ou chutes dus à un choc ou à un mauvais entretien ne sont pas couverts.", "After your service, follow the aftercare advice given at the salon. Lifting or loss caused by impact or poor care isn't covered.")}</li>
            </ul>
          ),
        },
        {
          id: "photos",
          title: t("Photos", "Photos"),
          body: (
            <p>
              {t(
                "On aime partager nos créations : on peut photographier tes ongles ou tes cils pour notre Instagram et ce site (jamais ton visage sans ton accord). Si tu préfères que non, dis-le-nous simplement avant ou pendant le rendez-vous.",
                "We love sharing our work: we may photograph your nails or lashes for our Instagram and this website (never your face without your consent). If you'd rather we didn't, just tell us before or during the appointment.",
              )}
            </p>
          ),
        },
        {
          id: "reclamation",
          title: t("Réclamations et médiation", "Complaints and mediation"),
          body: (
            <>
              <p>{t("Un souci avec ta prestation ? Écris-nous à ", "A problem with your service? Write to us at ")}{mail}{t(" : on trouve une solution ensemble.", " and we'll find a solution together.")}</p>
              <p>
                {t("Si aucun accord n'est trouvé, tu peux saisir gratuitement le médiateur de la consommation : ", "If no agreement is reached, you can contact the consumer mediator free of charge: ")}
                <strong>{V(legal.mediatorName)}</strong>
                {legal.mediatorUrl && <> (<a href={legal.mediatorUrl} target="_blank" rel="noreferrer">{legal.mediatorUrl.replace(/^https?:\/\//, "")}</a>)</>}.
              </p>
              <p>{t("Ces conditions sont soumises au droit français.", "These terms are governed by French law.")}</p>
            </>
          ),
        },
      ]}
    />
  );
}
