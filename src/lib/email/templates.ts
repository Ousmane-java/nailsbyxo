import { euros } from "../money";
import { fmtDateTime, fmtLong, fmtTime } from "../time";
import { SITE_URL, box, button, esc, gift, layout, p } from "./layout";
import { discountText } from "../booking-rules";

type Lang = "fr" | "en";
type ClientLite = { firstName: string; unsubscribeToken: string; lang?: string };
type BookingLite = {
  token: string;
  startsAt: Date;
  totalCents: number;
  paidOnlineCents: number;
  discountCents: number;
  discountLabel: string;
  optionsJson: string;
  service: { name: string; nameEn?: string };
  paymentMode?: string; // DEPOSIT | FULL
  depositCents?: number;
  refundedCents?: number;
};

// Langue des e-mails clientes : celle de leur dernière réservation / inscription. L'admin reste en français.
const langOf = (c: { lang?: string }): Lang => (c.lang === "en" ? "en" : "fr");
const en_ = (s: string | undefined, fr: string, lang: Lang) => (lang === "en" && s?.trim() ? s : fr);
const base = (lang: Lang) => (lang === "en" ? `${SITE_URL}/en` : SITE_URL);
const hello = (c: { firstName: string }, lang: Lang = "fr") => p(`${lang === "en" ? "Hi" : "Coucou"} ${esc(c.firstName)} 🍒`);
const unsub = (c: ClientLite) => `${base(langOf(c))}/desinscription/${c.unsubscribeToken}`;
const manage = (b: { token: string }, lang: Lang) => `${base(lang)}/reservation/${b.token}`;
const confirmUrl = (b: { token: string }, lang: Lang) => `${base(lang)}/reservation/${b.token}/confirmer`;
const bookUrl = (lang: Lang) => `${base(lang)}/reserver`;
const strong = (s: string) => `<strong style="font-weight:500">${s}</strong>`;
const when = (d: Date, lang: Lang) => esc(fmtDateTime(d, lang));

/** « ton acompte de 20 € est bien reçu » / « ton paiement de 45 € est bien reçu » / rien payé (cadeau). */
function paidSentence(b: BookingLite, lang: Lang) {
  const en = lang === "en";
  const amount = euros(b.paidOnlineCents, lang);
  if (b.paidOnlineCents <= 0) return en ? "Thank you! Your booking is in." : "Merci ! Ta réservation est prise en compte.";
  if (b.paymentMode === "FULL") return en ? `Thank you! Your booking is in and your payment of ${amount} has been received: you're all paid.` : `Merci ! Ta réservation est prise en compte et ton paiement de ${amount} est bien reçu : tout est réglé.`;
  return en ? `Thank you! Your booking is in and your ${amount} deposit has been received.` : `Merci ! Ta réservation est prise en compte et ton acompte de ${amount} est bien reçu.`;
}

/** Ce que la cliente garde ou récupère quand le rendez-vous est annulé (ou manqué). */
function moneyAfterCancel(b: BookingLite, by: "CLIENT" | "ADMIN" | "NO_SHOW", lang: Lang) {
  const en = lang === "en";
  const eur = (c: number) => euros(c, lang);
  const paid = b.paidOnlineCents;
  const refunded = b.refundedCents ?? 0;
  if (paid <= 0) return "";
  const delay = en ? "it usually shows on your account within 5 to 10 days, depending on your bank" : "il apparaît en général sous 5 à 10 jours, selon ta banque";
  if (by === "ADMIN") {
    if (refunded > 0) return p(en ? `We've refunded ${strong(eur(refunded))} to your card: ${delay}.` : `On t'a remboursé ${strong(eur(refunded))} sur ta carte : ${delay}.`);
    return p(en ? `Your payment of ${eur(paid)} will be refunded to you.` : `Ton paiement de ${eur(paid)} te sera remboursé.`);
  }
  const kept = paid - refunded;
  const keptText = b.paymentMode === "FULL" && by === "NO_SHOW"
    ? (en ? `As stated in the salon policies, your payment of ${eur(kept)} is kept.` : `Comme indiqué dans les règles du salon, ton paiement de ${eur(kept)} reste acquis.`)
    : (en ? `As stated in the salon policies, the deposit (${eur(kept)}) is kept.` : `Comme indiqué dans les règles du salon, l'acompte (${eur(kept)}) reste acquis.`);
  return p(keptText + (refunded > 0 ? (en ? ` The rest, ${strong(eur(refunded))}, has been refunded to your card: ${delay}.` : ` Le reste, ${strong(eur(refunded))}, t'a été remboursé sur ta carte : ${delay}.`) : ""));
}

function recap(b: BookingLite, lang: Lang = "fr", address?: string) {
  const en = lang === "en";
  const eur = (c: number) => euros(c, lang);
  const opts = JSON.parse(b.optionsJson) as { name: string; nameEn?: string }[];
  const rest = b.totalCents - b.paidOnlineCents;
  return box(
    `${strong(esc(en_(b.service.nameEn, b.service.name, lang)))}${opts.length ? ` · ${opts.map((o) => esc(en_(o.nameEn, o.name, lang))).join(", ")}` : ""}<br>
${when(b.startsAt, lang)}<br>
${b.discountCents ? `${b.discountLabel.startsWith("Code promo ") ? esc(discountText(b, lang)) : en ? "Gift applied" : `Cadeau appliqué : ${esc(b.discountLabel)}`} (-${eur(b.discountCents)})<br>` : ""}
Total : ${eur(b.totalCents)} · ${en ? "Paid online" : "Réglé en ligne"} : ${eur(b.paidOnlineCents)}<br>
${rest > 0 ? `${en ? "Left to pay at the salon" : "Reste à régler sur place"} : ${strong(eur(rest))}` : en ? "All paid 🤍" : "Tout est réglé 🤍"}
${address ? `<br><span style="color:#7A6A66">${en ? "Address" : "Adresse"} : ${esc(address)}</span>` : ""}`,
  );
}

type SiteLite = { privateAddress: string; areaLabel: string; accessInfo: string; accessInfoEn?: string; instagram: string };

/** Bloc « infos pratiques » : adresse exacte, accès, boutons calendrier / itinéraire. */
function practical(b: BookingLite, site: SiteLite, lang: Lang) {
  const en = lang === "en";
  const address = site.privateAddress || site.areaLabel;
  const access = en_(site.accessInfoEn, site.accessInfo, lang);
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return box(
    `<div style="font-size:13px;letter-spacing:.18em;color:#7A6A66">${en ? "ADDRESS" : "ADRESSE"}</div>
<div style="font-size:20px;margin:4px 0 2px">${esc(address)}</div>
${access ? `<div style="color:#7A6A66">${esc(access)}</div>` : ""}
<div style="margin-top:10px"><a href="${maps}" style="color:#7B0F1F">${en ? "Get directions →" : "Voir l'itinéraire →"}</a> &nbsp;·&nbsp; <a href="${SITE_URL}/api/ics/${b.token}" style="color:#7B0F1F">${en ? "Add to my calendar →" : "Ajouter à mon calendrier →"}</a></div>`,
  );
}

export const T = {
  /** Juste après le paiement : la réservation est reçue, la confirmation arrive. */
  bookingReceived(c: ClientLite, b: BookingLite) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Your booking has been received 💌" : "Ta réservation est bien reçue 💌",
      html: layout({
        lang,
        preheader: `${en ? "Booking for" : "Réservation pour le"} ${fmtDateTime(b.startsAt, lang)}`,
        title: en ? "Booking received" : "Réservation bien reçue",
        body:
          hello(c, lang) +
          p(paidSentence(b, lang)) +
          p(
            en
              ? `We're checking the schedule and ${strong("will confirm your appointment very soon")} by e-mail, with all the practical info.`
              : `On vérifie le planning et ${strong("on te confirme ton rendez-vous très vite")} par e-mail, avec toutes les infos pratiques.`,
          ) +
          recap(b, lang) +
          button(en ? "Track my booking" : "Suivre ma réservation", manage(b, lang)),
      }),
    };
  },

  /** Envoyé quand l'admin confirme : adresse exacte, accès, rappel des règles, prochain e-mail. */
  /** rules : règles du salon déjà rédigées dans la langue de la cliente (« Retards : 10 min… »). */
  bookingConfirmed(c: ClientLite, b: BookingLite, site: SiteLite, reminderAtDate?: Date | null, rules: string[] = []) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "It's confirmed ✨ Your Élite Beauté Paris appointment" : "C'est confirmé ✨ Ton rendez-vous Élite Beauté Paris",
      html: layout({
        lang,
        preheader: `${en ? "Appointment confirmed for" : "Rendez-vous confirmé le"} ${fmtDateTime(b.startsAt, lang)}`,
        title: en ? "Your appointment is confirmed" : "Ton rendez-vous est confirmé",
        body:
          hello(c, lang) +
          p(
            en
              ? `Your slot is confirmed: ${strong(when(b.startsAt, lang))}. We can't wait to take care of you.`
              : `Ton créneau est confirmé : ${strong(when(b.startsAt, lang))}. On a hâte de prendre soin de toi.`,
          ) +
          recap(b, lang) +
          practical(b, site, lang) +
          (rules.length ? p(`${strong(en ? "Good to know" : "Bon à savoir")}<br>${rules.map((r) => `· ${esc(r)}`).join("<br>")}`) : "") +
          (reminderAtDate
            ? p(
                en
                  ? `On ${when(reminderAtDate, lang)}, you'll get a short e-mail to confirm you're coming in one click 🤍`
                  : `Le ${when(reminderAtDate, lang)}, tu recevras un petit e-mail pour confirmer ta venue en un clic 🤍`,
              )
            : "") +
          button(en ? "View my appointment" : "Voir mon rendez-vous", manage(b, lang)),
      }),
    };
  },

  reminder(c: ClientLite, b: BookingLite, address: string) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Your appointment is coming up ✨ Can you confirm?" : "Ton rendez-vous approche ✨ Tu confirmes ?",
      html: layout({
        lang,
        preheader: en
          ? `Your appointment on ${fmtLong(b.startsAt, lang)} at ${fmtTime(b.startsAt, lang)}`
          : `Ton rendez-vous du ${fmtLong(b.startsAt)} à ${fmtTime(b.startsAt)}`,
        title: en ? "See you very soon" : "On se voit très vite",
        body:
          hello(c, lang) +
          p(en ? `Your appointment is coming up: ${strong(when(b.startsAt, lang))}.` : `Ton rendez-vous approche : ${strong(when(b.startsAt, lang))}.`) +
          p(en ? "Just one click to confirm you're coming, and your slot is secured." : "Un petit clic pour nous confirmer ta venue, et ton créneau est assuré.") +
          button(en ? "I confirm I'm coming" : "Je confirme ma venue", confirmUrl(b, lang)) +
          recap(b, lang, address),
      }),
    };
  },

  confirmNudge(c: ClientLite, b: BookingLite) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Can you confirm you're coming? 🤍" : "Tu confirmes ta venue ? 🤍",
      html: layout({
        lang,
        preheader: en ? "Just your confirmation missing" : "Il manque juste ta confirmation",
        title: en ? "Your confirmation is missing" : "Il manque ta confirmation",
        body:
          hello(c, lang) +
          p(
            en
              ? `We haven't received your confirmation for ${when(b.startsAt, lang)} yet. One click is all it takes.`
              : `On n'a pas encore reçu ta confirmation pour ${when(b.startsAt, lang)}. Un seul clic suffit.`,
          ) +
          button(en ? "I confirm I'm coming" : "Je confirme ma venue", confirmUrl(b, lang)),
      }),
    };
  },

  cancelled(c: ClientLite, b: BookingLite, by: "CLIENT" | "ADMIN") {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Your appointment is cancelled" : "Ton rendez-vous est annulé",
      html: layout({
        lang,
        preheader: en ? "Your appointment has been cancelled" : "Annulation de ton rendez-vous",
        title: en ? "Appointment cancelled" : "Rendez-vous annulé",
        body:
          hello(c, lang) +
          p(en ? `Your appointment on ${when(b.startsAt, lang)} has been cancelled.` : `Ton rendez-vous du ${when(b.startsAt, lang)} est bien annulé.`) +
          (by === "ADMIN" ? p(en ? "The cancellation came from us, we're so sorry 🤍" : "L'annulation vient de nous, on est vraiment désolées 🤍") : "") +
          moneyAfterCancel(b, by, lang) +
          button(en ? "Choose a new slot" : "Choisir un nouveau créneau", bookUrl(lang)),
      }),
    };
  },

  /** Remboursement sur la carte : paiement arrivé trop tard (late) ou remboursement fait depuis l'admin (manual). */
  refunded(c: ClientLite, b: BookingLite, amountCents: number, reason: "late" | "manual") {
    const lang = langOf(c);
    const en = lang === "en";
    const amount = euros(amountCents, lang);
    const delay = en ? "It usually shows on your account within 5 to 10 days, depending on your bank." : "Il apparaît en général sous 5 à 10 jours, selon ta banque.";
    return {
      subject: en ? `Refund of ${amount}` : `Remboursement de ${amount}`,
      html: layout({
        lang,
        preheader: en ? `${amount} refunded to your card` : `${amount} remboursés sur ta carte`,
        title: en ? "Refund on its way" : "Remboursement effectué",
        body:
          hello(c, lang) +
          (reason === "late"
            ? p(
                en
                  ? `Your payment for ${strong(when(b.startsAt, lang))} arrived after the slot was released, and someone else booked it in the meantime. We're so sorry 🤍 We've refunded you in full: ${strong(amount)}.`
                  : `Ton paiement pour le ${strong(when(b.startsAt, lang))} est arrivé après la libération du créneau, qui a été repris entre-temps. On est vraiment désolées 🤍 On t'a remboursé intégralement : ${strong(amount)}.`,
              )
            : p(en ? `We've refunded ${strong(amount)} to your card for your appointment on ${when(b.startsAt, lang)}.` : `On t'a remboursé ${strong(amount)} sur ta carte pour ton rendez-vous du ${when(b.startsAt, lang)}.`)) +
          p(delay) +
          (reason === "late" ? button(en ? "Choose another slot" : "Choisir un autre créneau", bookUrl(lang)) : button(en ? "View my appointment" : "Voir mon rendez-vous", manage(b, lang))),
      }),
    };
  },

  noShow(c: ClientLite, b: BookingLite) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "We were waiting for you 🤍" : "On t'a attendue 🤍",
      html: layout({
        lang,
        preheader: en ? "Your appointment couldn't go ahead" : "Ton rendez-vous n'a pas pu avoir lieu",
        title: en ? "We were waiting for you" : "On t'a attendue",
        body:
          hello(c, lang) +
          p(
            en
              ? `We were expecting you for your appointment on ${when(b.startsAt, lang)}, but you couldn't make it.`
              : `On t'attendait pour ton rendez-vous du ${when(b.startsAt, lang)}, mais tu n'as pas pu venir.`,
          ) +
          moneyAfterCancel(b, "NO_SHOW", lang) +
          p(en ? "We hope everything is okay, and we'd love to see you again whenever you like." : "On espère que tout va bien, et on sera ravies de te retrouver quand tu veux.") +
          button(en ? "Choose a new slot" : "Choisir un nouveau créneau", bookUrl(lang)),
      }),
    };
  },

  thanks(c: ClientLite, reviewUrl: string) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Thank you for your visit 🍒" : "Merci pour ta visite 🍒",
      html: layout({
        lang,
        preheader: en ? "Thank you, it was a pleasure" : "Merci, c'était un plaisir",
        title: en ? "Thank you for your visit" : "Merci pour ta visite",
        body:
          hello(c, lang) +
          p(
            en
              ? "It was a real pleasure taking care of you. We hope you love the result as much as we do."
              : "C'était un vrai plaisir de prendre soin de toi. On espère que le résultat te fait sourire à chaque regard.",
          ) +
          p(
            en
              ? `If you have a second, your review helps us so much. And feel free to tag us ${strong("@elite_beaute11")} in your photos 💋`
              : `Si tu as une seconde, ton avis nous aide énormément. Et n'hésite pas à nous taguer ${strong("@elite_beaute11")} sur tes photos 💋`,
          ) +
          (reviewUrl ? button(en ? "Leave a review" : "Laisser un avis", reviewUrl) : ""),
      }),
    };
  },

  relance(step: 1 | 2 | 3, c: ClientLite, offerLabel: string) {
    const lang = langOf(c);
    const en = lang === "en";
    const data = (
      en
        ? {
            1: {
              subject: "Time for a little refresh 💋",
              title: "Time for a refresh?",
              text: "A few weeks have passed since your last visit: it's the perfect time for an infill, nails or lashes, before your favourite slots are gone.",
            },
            2: {
              subject: "Shall we take care of your nails? ✨",
              title: "Let's take care of your nails",
              text: "Your set is reaching the end of its lovely life. After 4 weeks, an infill often isn't enough: book soon to keep everything healthy and perfect.",
            },
            3: {
              subject: "We miss you 🍒",
              title: "We miss you",
              text: "It's been a while since we've seen you. To tempt you back, we've set aside a little gift just for you.",
            },
          }
        : {
            1: {
              subject: "C'est l'heure d'un petit rafraîchissement 💋",
              title: "Un petit rafraîchissement ?",
              text: "Quelques semaines ont passé depuis ta dernière visite : c'est le moment idéal pour un remplissage, ongles ou cils, avant que tes créneaux préférés ne partent.",
            },
            2: {
              subject: "On prend soin de tes ongles ? ✨",
              title: "Prenons soin de tes ongles",
              text: "Ta pose arrive au bout de sa jolie vie. Au-delà de 4 semaines, un remplissage ne suffit souvent plus : réserve vite pour garder un résultat sain et parfait.",
            },
            3: {
              subject: "Tu nous manques 🍒",
              title: "Tu nous manques",
              text: "Ça fait un moment qu'on ne t'a pas vue. Pour te donner envie de revenir, on t'a mis un petit cadeau de côté.",
            },
          }
    )[step];
    return {
      subject: data.subject,
      html: layout({
        lang,
        preheader: data.text.slice(0, 90),
        title: data.title,
        body:
          hello(c, lang) +
          p(data.text) +
          (step === 3 && offerLabel ? gift(esc(offerLabel)) : "") +
          button(en ? "Book my slot" : "Réserver mon créneau", bookUrl(lang)),
        unsubscribeUrl: unsub(c),
      }),
    };
  },

  birthday(daysLeft: number, c: ClientLite, giftLabel: string) {
    const lang = langOf(c);
    const en = lang === "en";
    const titles: Record<string, [string, string]> = en
      ? {
          far: ["Your birthday is coming up 🎂", "A gift is waiting for your birthday. Why not celebrate with a beauty treat that's all yours?"],
          mid: ["A little treat for your birthday? 🍒", "Your birthday gift is still waiting. Slots go fast, book yours."],
          near: ["Just a few days to go ✨", "Your birthday is almost here: it's the final stretch to book your birthday treat."],
        }
      : {
          far: ["Ton anniversaire approche 🎂", "Un cadeau t'attend pour ton anniversaire. Et si tu fêtais ça avec un moment beauté rien qu'à toi ?"],
          mid: ["Un moment beauté pour ton anniversaire ? 🍒", "Ton cadeau d'anniversaire t'attend toujours. Les créneaux partent vite, réserve le tien."],
          near: ["Plus que quelques jours ✨", "Ton anniversaire est tout proche : c'est la dernière ligne droite pour réserver ton rendez-vous beauté d'anniversaire."],
        };
    const [subject, text] = titles[daysLeft > 15 ? "far" : daysLeft > 5 ? "mid" : "near"];
    return {
      subject,
      html: layout({
        lang,
        preheader: text,
        title: subject.replace(/ [^ ]+$/, ""),
        body: hello(c, lang) + p(text) + gift(esc(giftLabel)) + button(en ? "Book my birthday treat" : "Réserver mon rendez-vous", bookUrl(lang)),
        unsubscribeUrl: unsub(c),
      }),
    };
  },

  welcome(c: ClientLite, giftLabel: string) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Welcome to Élite Beauté 💋" : "Bienvenue chez Élite Beauté 💋",
      html: layout({
        lang,
        preheader: en ? "Your account is ready" : "Ton compte est créé",
        title: en ? "Welcome" : "Bienvenue",
        body:
          hello(c, lang) +
          p(
            en
              ? "Your account is ready: your appointments, loyalty card and gifts are now all in one place."
              : "Ton compte est créé : tes rendez-vous, ta carte fidélité et tes cadeaux sont maintenant réunis au même endroit.",
          ) +
          (giftLabel ? gift(esc(giftLabel)) : "") +
          button(en ? "My account" : "Mon espace", `${base(lang)}/compte`),
      }),
    };
  },

  passwordReset(c: { firstName: string; lang?: string }, url: string) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "Your new password 🔑" : "Ton nouveau mot de passe 🔑",
      html: layout({
        lang,
        preheader: en ? "Link valid for 1 hour" : "Lien valable 1 heure",
        title: en ? "New password" : "Nouveau mot de passe",
        body:
          hello(c, lang) +
          p(
            en
              ? "You asked to change your password. Click below to choose a new one. The link is valid for 1 hour."
              : "Tu as demandé à changer ton mot de passe. Clique ci-dessous pour en choisir un nouveau. Le lien est valable 1 heure.",
          ) +
          button(en ? "Choose my password" : "Choisir mon mot de passe", url) +
          p(
            `<span style="font-size:15px;color:#7A6A66">${
              en
                ? "If this wasn't you, just ignore this e-mail: your current password still works."
                : "Si ce n'est pas toi, ignore simplement cet e-mail : ton mot de passe actuel reste valable."
            }</span>`,
          ),
      }),
    };
  },

  adminPasswordReset(url: string) {
    return {
      subject: "Admin Élite Beauté Paris · nouveau mot de passe",
      html: layout({
        preheader: "Lien valable 1 heure",
        title: "Accès administration",
        body:
          p("Une demande de nouveau mot de passe a été faite pour l'administration du site. Le lien est valable 1 heure.") +
          button("Choisir un nouveau mot de passe", url) +
          p('<span style="font-size:15px;color:#7A6A66">Si ce n\'est pas toi, ignore cet e-mail : ton mot de passe actuel reste valable.</span>'),
      }),
    };
  },

  profileNudge(c: ClientLite) {
    const lang = langOf(c);
    const en = lang === "en";
    return {
      subject: en ? "One detail missing for your gift 🎁" : "Il te manque une info pour ton cadeau 🎁",
      html: layout({
        lang,
        preheader: en ? "Add your birthday" : "Renseigne ton anniversaire",
        title: en ? "A gift every year" : "Un cadeau chaque année",
        body:
          hello(c, lang) +
          p(
            en
              ? "Add your birthday in your account and receive a little treat every year 🤍"
              : "Renseigne la date de ton anniversaire dans ton espace et reçois une petite attention chaque année 🤍",
          ) +
          button(en ? "Complete my profile" : "Compléter mon profil", `${base(lang)}/compte`),
        unsubscribeUrl: unsub(c),
      }),
    };
  },

  adminNewBooking(clientName: string, b: BookingLite & { id?: string }) {
    return {
      subject: `Nouvelle réservation à confirmer · ${clientName}`,
      html: layout({
        preheader: `${b.service.name} · ${fmtDateTime(b.startsAt)}`,
        title: "Nouvelle réservation",
        body:
          p(
            `<strong style="font-weight:500">${esc(clientName)}</strong> vient de réserver et ${
              b.paidOnlineCents <= 0 ? "n'a rien eu à payer (cadeau)" : b.paymentMode === "FULL" ? `a payé la totalité (${euros(b.paidOnlineCents)})` : `a payé son acompte (${euros(b.paidOnlineCents)})`
            }. Confirme le rendez-vous pour lui envoyer la confirmation.`,
          ) +
          recap(b) +
          (b.id ? button("Confirmer le rendez-vous", `${SITE_URL}/admin/reservations/${b.id}`) : ""),
      }),
    };
  },

  adminVenueConfirmed(clientName: string, b: BookingLite) {
    return {
      subject: `✓ ${clientName} a confirmé sa venue`,
      html: layout({
        preheader: `${b.service.name} · ${fmtDateTime(b.startsAt)}`,
        title: "Venue confirmée",
        body: p(`<strong style="font-weight:500">${esc(clientName)}</strong> a confirmé sa venue pour le ${esc(fmtDateTime(b.startsAt))}.`) + recap(b),
      }),
    };
  },

  adminUnconfirmed(clientName: string, b: BookingLite) {
    return {
      subject: `Pas de confirmation · ${clientName}`,
      html: layout({
        preheader: "Une cliente n'a pas confirmé",
        title: "Confirmation manquante",
        body: p(`${esc(clientName)} n'a pas encore confirmé sa venue pour le ${esc(fmtDateTime(b.startsAt))}.`) + recap(b),
      }),
    };
  },
};
