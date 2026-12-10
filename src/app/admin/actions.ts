"use server";
import { lockedMinutes, loginFailed, loginOk } from "@/lib/throttle";

import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { sendEmail } from "@/lib/email/send";
import { T } from "@/lib/email/templates";
import { SITE_URL } from "@/lib/email/layout";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { endAdminSession, requireAdmin, startAdminSession } from "@/lib/session";
import { getSetting, saveSetting, type Announcement } from "@/lib/settings";
import { euros, toCents } from "@/lib/money";
import { parisParts, parisToUtc } from "@/lib/time";
import { cancelBooking, completeBooking, confirmBooking, markNoShow, markPaid, resendConfirmation, sendReminder, sendThanks } from "@/lib/bookingOps";
import { findOrCreateClient } from "@/lib/clients";
import { autoEnglish, translationEnabled } from "@/lib/translate";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string, d = 0) => {
  const v = Number(String(fd.get(k) ?? "").replace(",", "."));
  return Number.isFinite(v) && String(fd.get(k) ?? "") !== "" ? v : d;
};
const b = (fd: FormData, k: string) => fd.get(k) === "on";
// Tout changement de l'admin rafraîchit la page admin concernée ET tout le site client (FR et EN).
const done = (path: string) => {
  revalidatePath(path, "layout");
  revalidatePath("/", "layout");
};

// ---------- Connexion
type Msg = { error?: string; ok?: string };

export async function adminLogin(_: Msg, fd: FormData): Promise<Msg> {
  const email = s(fd, "email").toLowerCase();
  const key = `admin:${email}`;
  const wait = await lockedMinutes(key);
  if (wait) return { error: `Trop d'essais. Réessaie dans ${wait} min.` };
  const admin = await db.admin.findUnique({ where: { email } });
  if (!admin || !(await bcrypt.compare(s(fd, "password"), admin.passwordHash))) {
    await loginFailed(key);
    return { error: "Identifiants incorrects" };
  }
  await loginOk(key);
  await startAdminSession(admin.id);
  redirect("/admin");
}

// ---------- Mot de passe oublié (admin)
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function requestAdminReset(_: Msg, fd: FormData): Promise<Msg> {
  const ok = { ok: "Si cet e-mail est celui de l'administration, un lien vient de partir (valable 1 heure)." };
  const admin = await db.admin.findUnique({ where: { email: s(fd, "email").toLowerCase() } });
  if (!admin) return ok;
  const token = randomBytes(32).toString("base64url");
  await db.admin.update({
    where: { id: admin.id },
    data: { resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + 3600000) },
  });
  await sendEmail({ kind: "ADMIN_RESET", to: admin.email, ...T.adminPasswordReset(`${SITE_URL}/admin/reinitialiser/${token}`) });
  return ok;
}

export async function resetAdminPassword(token: string, _: Msg, fd: FormData): Promise<Msg> {
  const password = s(fd, "password");
  if (password.length < 10) return { error: "10 caractères minimum" };
  if (password !== s(fd, "confirm")) return { error: "Les deux mots de passe ne sont pas identiques" };
  const admin = await db.admin.findUnique({ where: { resetTokenHash: hashToken(token) } });
  if (!admin || !admin.resetExpiresAt || admin.resetExpiresAt < new Date()) return { error: "Lien expiré. Refais une demande." };
  await db.admin.update({
    where: { id: admin.id },
    data: { passwordHash: await bcrypt.hash(password, 10), resetTokenHash: null, resetExpiresAt: null },
  });
  await startAdminSession(admin.id);
  redirect("/admin");
}

export async function adminLogout() {
  await endAdminSession();
  redirect("/admin/connexion");
}

export async function changePassword(_: Msg, fd: FormData): Promise<Msg> {
  const admin = await requireAdmin();
  if (!(await bcrypt.compare(s(fd, "current"), admin.passwordHash))) return { error: "Mot de passe actuel incorrect" };
  if (s(fd, "next").length < 10) return { error: "10 caractères minimum" };
  await db.admin.update({
    where: { id: admin.id },
    data: { passwordHash: await bcrypt.hash(s(fd, "next"), 10), email: s(fd, "email").toLowerCase() || admin.email },
  });
  return { ok: "Identifiants mis à jour" };
}

// ---------- Réservations
/** Rembourse sur la carte (Stripe). Renvoie un message d'erreur, ou null si tout va bien. */
async function refundBooking(id: string, amountCents?: number, notify?: "manual"): Promise<string | null> {
  const { refundPayment, stripeEnabled } = await import("@/lib/stripe");
  const b = await db.booking.findUnique({ where: { id } });
  if (!b?.paymentRef?.startsWith("pi_") || !stripeEnabled()) return "Ce paiement n'est pas passé par Stripe : rembourse la cliente directement.";
  const max = b.paidOnlineCents - b.refundedCents;
  const amount = amountCents ?? max;
  if (amount <= 0 || amount > max) return `Montant invalide (maximum ${euros(max)}).`;
  try {
    await refundPayment(id, b.paymentRef, amount, "Remboursement depuis l'admin", notify);
    return null;
  } catch (e) {
    return e instanceof Error ? `Stripe : ${e.message}` : "Remboursement impossible";
  }
}

export async function bookingAction(id: string, fd: FormData) {
  await requireAdmin();
  const action = s(fd, "action");
  const booking = await db.booking.findUnique({ where: { id } });
  if (!booking) return;
  switch (action) {
    // Étape 1 — paiement reçu hors site (PayPal, espèces…) : valide + e-mail de confirmation
    case "markPaid":
      await markPaid(id, toCents(fd.get("amount")), "ADMIN");
      break;
    case "confirmBooking":
      await confirmBooking(id);
      break;
    case "resendConfirmation":
      await resendConfirmation(id);
      break;
    // Étape 2 — rappel avec le bouton « Je confirme ma venue »
    case "sendReminder":
      await sendReminder(id);
      break;
    // Étape 4 — pose terminée : e-mail « merci + avis »
    case "complete":
      await completeBooking(id, toCents(fd.get("paidOnSite")));
      break;
    case "resendThanks":
      await sendThanks(id, true);
      break;
    // Barre du haut
    case "late":
      await db.booking.update({ where: { id }, data: { lateFeeCents: toCents(fd.get("lateFee")) } });
      break;
    case "noshow":
      await markNoShow(id);
      break;
    case "cancel":
      // Annulation de ma part : l'acompte est rendu (case cochée par défaut si payé par Stripe)
      if (fd.get("refund") === "on") {
        const err = await refundBooking(id);
        if (err) redirect(`/admin/reservations/${id}?erreur=${encodeURIComponent(err)}`);
      }
      await cancelBooking(id, "ADMIN");
      done("/admin");
      redirect(`/admin/reservations/${id}`);
    case "refund": {
      const err = await refundBooking(id, toCents(fd.get("amount")), "manual"); // la cliente reçoit l'e-mail « remboursement »
      done("/admin");
      // Adresse propre : un ancien message d'erreur ne doit pas rester affiché
      redirect(`/admin/reservations/${id}${err ? `?erreur=${encodeURIComponent(err)}` : ""}`);
    }
    case "note":
      await db.booking.update({ where: { id }, data: { adminNote: s(fd, "adminNote") } });
      break;
    case "move": {
      const startsAt = parisToUtc(s(fd, "date"), s(fd, "time"));
      const dur = booking.endsAt.getTime() - booking.startsAt.getTime();
      await db.booking.update({ where: { id }, data: { startsAt, endsAt: new Date(startsAt.getTime() + dur) } });
      break;
    }
  }
  done("/admin");
}

export async function createManualBooking(_: Msg, fd: FormData): Promise<Msg> {
  await requireAdmin();
  const service = await db.service.findUnique({ where: { id: s(fd, "serviceId") } });
  if (!service) return { error: "Choisis une prestation" };
  if (!s(fd, "email") || !s(fd, "firstName")) return { error: "Prénom et e-mail requis" };
  const client = await findOrCreateClient({ email: s(fd, "email"), firstName: s(fd, "firstName"), lastName: s(fd, "lastName"), phone: s(fd, "phone") });
  const startsAt = parisToUtc(s(fd, "date"), s(fd, "time"));
  const duration = n(fd, "duration", service.durationMin);
  const total = fd.get("total") ? toCents(fd.get("total")) : service.priceCents;
  const paid = toCents(fd.get("paid"));
  const booking = await db.booking.create({
    data: {
      clientId: client.id,
      serviceId: service.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + duration * 60000),
      totalCents: total,
      depositCents: paid,
      paymentMode: paid >= total ? "FULL" : "DEPOSIT",
      rulesAcceptedAt: new Date(),
      adminNote: s(fd, "adminNote"),
    },
  });
  await markPaid(booking.id, paid, "ADMIN", { autoConfirm: true }); // ajouté par l'admin = déjà confirmé
  redirect(`/admin/reservations/${booking.id}`);
}

// ---------- Prestations
export async function saveCategory(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name") || "Nouvelle catégorie";
  const old = id ? await db.category.findUnique({ where: { id } }) : null;
  const universe = s(fd, "universe");
  const [nameEn, universeEn] = await autoEnglish([
    { fr: name, oldFr: old?.name, oldEn: old?.nameEn },
    { fr: universe, oldFr: old?.universe, oldEn: old?.universeEn },
  ]);
  const data = { name, nameEn, universe, universeEn, position: n(fd, "position") };
  const cat = id ? await db.category.update({ where: { id }, data }) : await db.category.create({ data });
  // Photo de la catégorie (accueil) : choisie à la main, ou vide pour la photo automatique
  if (fd.has("photo")) {
    const photos = (await getSetting("categoryPhotos")).byId;
    const photo = s(fd, "photo");
    if (photo) photos[cat.id] = photo;
    else delete photos[cat.id];
    await saveSetting("categoryPhotos", { byId: photos });
  }
  done("/admin/prestations");
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  const count = await db.service.count({ where: { categoryId: id } });
  if (count === 0) await db.category.delete({ where: { id } });
  done("/admin/prestations");
}

export async function saveService(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name") || "Nouvelle prestation";
  const description = s(fd, "description");
  const old = id ? await db.service.findUnique({ where: { id } }) : null;
  const [nameEn, descriptionEn] = await autoEnglish([
    { fr: name, oldFr: old?.name, oldEn: old?.nameEn },
    { fr: description, oldFr: old?.description, oldEn: old?.descriptionEn },
  ]);
  const data = {
    name,
    description,
    nameEn,
    descriptionEn,
    priceCents: toCents(fd.get("price")),
    priceFrom: b(fd, "priceFrom"),
    compareAtCents: fd.get("compareAt") && toCents(fd.get("compareAt")) > toCents(fd.get("price")) ? toCents(fd.get("compareAt")) : null,
    durationMin: Math.max(5, n(fd, "duration", 60)),
    rebookDays: n(fd, "rebookDays", 21),
    position: n(fd, "position"),
    active: b(fd, "active"),
    imageUrl: s(fd, "imageUrl") || null,
    categoryId: s(fd, "categoryId"),
  };
  if (id) await db.service.update({ where: { id }, data });
  else await db.service.create({ data });
  done("/admin/prestations");
}

export async function deleteService(id: string) {
  await requireAdmin();
  const used = await db.booking.count({ where: { serviceId: id } });
  // Une prestation déjà réservée est masquée plutôt que supprimée (historique).
  if (used) await db.service.update({ where: { id }, data: { active: false } });
  else await db.service.delete({ where: { id } });
  done("/admin/prestations");
}

export async function saveOption(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name") || "Option";
  const old = id ? await db.serviceOption.findUnique({ where: { id } }) : null;
  const [nameEn] = await autoEnglish([{ fr: name, oldFr: old?.name, oldEn: old?.nameEn }]);
  const data = { name, nameEn, priceCents: toCents(fd.get("price")), extraMinutes: n(fd, "extraMinutes"), active: b(fd, "active") };
  if (id) await db.serviceOption.update({ where: { id }, data });
  else await db.serviceOption.create({ data: { ...data, serviceId: s(fd, "serviceId") } });
  done("/admin/prestations");
}

export async function deleteOption(id: string) {
  await requireAdmin();
  await db.serviceOption.delete({ where: { id } });
  done("/admin/prestations");
}

// ---------- Planning
export async function saveWeek(fd: FormData) {
  await requireAdmin();
  for (let d = 0; d < 7; d++) {
    const data = {
      isOpen: b(fd, `open-${d}`),
      openTime: s(fd, `start-${d}`) || "09:00",
      closeTime: s(fd, `end-${d}`) || "18:00",
      breakStart: s(fd, `bstart-${d}`) || null,
      breakEnd: s(fd, `bend-${d}`) || null,
      surchargeFrom: s(fd, `sfrom-${d}`) || null,
      surchargeCents: s(fd, `sfrom-${d}`) ? toCents(fd.get(`samount-${d}`)) : 0,
    };
    await db.workDay.upsert({ where: { weekday: d }, create: { weekday: d, ...data }, update: data });
  }
  done("/admin/planning");
}

export async function saveBookingRules(fd: FormData) {
  await requireAdmin();
  await saveSetting("booking", {
    allowDeposit: b(fd, "allowDeposit"),
    allowFull: b(fd, "allowFull"),
    depositType: s(fd, "depositType") === "fixed" ? "fixed" : "percent",
    depositPercent: Math.min(100, Math.max(0, n(fd, "depositPercent", 50))),
    depositCents: toCents(fd.get("deposit")),
    slotStepMin: n(fd, "slotStepMin", 60),
    minNoticeHours: n(fd, "minNoticeHours", 12),
    bookingWindowDays: Math.max(1, n(fd, "bookingWindowDays", 31)),
  });
  done("/admin/planning");
}

export async function addTimeOff(fd: FormData) {
  await requireAdmin();
  const startDate = s(fd, "startDate");
  const endDate = s(fd, "endDate") || startDate;
  const allDay = b(fd, "allDay");
  const startsAt = parisToUtc(startDate, allDay ? "00:00" : s(fd, "startTime") || "00:00");
  const endsAt = parisToUtc(endDate, allDay ? "23:59" : s(fd, "endTime") || "23:59");
  if (endsAt > startsAt) await db.timeOff.create({ data: { startsAt, endsAt, reason: s(fd, "reason") } });
  done("/admin/planning");
}

export async function deleteTimeOff(id: string) {
  await requireAdmin();
  await db.timeOff.delete({ where: { id } });
  done("/admin/planning");
}

// ---------- Clientes
export async function saveClientNotes(id: string, fd: FormData) {
  await requireAdmin();
  const day = n(fd, "birthdayDay") || null;
  const month = n(fd, "birthdayMonth") || null;
  await db.client.update({
    where: { id },
    data: {
      adminNotes: s(fd, "adminNotes"),
      phone: s(fd, "phone"),
      allergies: s(fd, "allergies"),
      nailShape: s(fd, "nailShape"),
      birthdayDay: day && month ? day : null,
      birthdayMonth: day && month ? month : null,
    },
  });
  done("/admin/clientes");
}

export async function giftReward(clientId: string, fd: FormData) {
  await requireAdmin();
  const days = n(fd, "days", 60);
  const now = new Date();
  await db.reward.create({
    data: {
      clientId,
      kind: "MANUAL",
      label: s(fd, "label") || "Petit cadeau",
      amountCents: n(fd, "percent") ? 0 : toCents(fd.get("amount")),
      percent: n(fd, "percent"),
      capCents: toCents(fd.get("cap")),
      validFrom: now,
      validUntil: new Date(now.getTime() + days * 86400000),
    },
  });
  done("/admin/clientes");
}

// ---------- Accueil / site
export async function saveHero(fd: FormData) {
  await requireAdmin();
  const old = await getSetting("hero");
  const fr = { eyebrow: s(fd, "eyebrow"), title: s(fd, "title"), subtitle: s(fd, "subtitle"), ctaLabel: s(fd, "ctaLabel") || "Réserver" };
  const [eyebrowEn, titleEn, subtitleEn, ctaLabelEn] = await autoEnglish([
    { fr: fr.eyebrow, oldFr: old.eyebrow, oldEn: old.eyebrowEn },
    { fr: fr.title, oldFr: old.title, oldEn: old.titleEn },
    { fr: fr.subtitle, oldFr: old.subtitle, oldEn: old.subtitleEn },
    { fr: fr.ctaLabel, oldFr: old.ctaLabel, oldEn: old.ctaLabelEn },
  ]);
  await saveSetting("hero", {
    mediaType: s(fd, "mediaType") === "video" ? "video" : "image",
    videoUrl: s(fd, "videoUrl"),
    imageUrl: s(fd, "imageUrl"),
    posterUrl: s(fd, "posterUrl"),
    ...fr,
    overlay: Math.min(80, Math.max(0, n(fd, "overlay", 35))),
    eyebrowEn,
    titleEn,
    subtitleEn,
    ctaLabelEn,
  });
  done("/");
}

export async function saveSite(fd: FormData) {
  await requireAdmin();
  const old = await getSetting("site");
  const keys = ["tagline", "areaLabel", "accessInfo", "aboutTitle", "aboutText"] as const;
  const en = await autoEnglish(keys.map((k) => ({ fr: s(fd, k), oldFr: old[k], oldEn: old[`${k}En`] })));
  await saveSetting("site", {
    brandName: s(fd, "brandName"),
    tagline: s(fd, "tagline"),
    areaLabel: s(fd, "areaLabel"),
    privateAddress: s(fd, "privateAddress"),
    accessInfo: s(fd, "accessInfo"),
    instagram: s(fd, "instagram").replace(/^@/, "").trim(),
    tiktok: s(fd, "tiktok").replace(/^@/, "").trim(),
    hoursLabel: s(fd, "hoursLabel"),
    hoursLabelEn: s(fd, "hoursLabel") === old.hoursLabel ? old.hoursLabelEn : s(fd, "hoursLabel"),
    aboutTitle: s(fd, "aboutTitle"),
    aboutText: s(fd, "aboutText"),
    aboutImageUrl: s(fd, "aboutImageUrl"),
    googleReviewUrl: s(fd, "googleReviewUrl"),
    taglineEn: en[0],
    areaLabelEn: en[1],
    accessInfoEn: en[2],
    aboutTitleEn: en[3],
    aboutTextEn: en[4],
  });
  done("/");
}

export async function saveLegal(fd: FormData) {
  await requireAdmin();
  const keys = ["ownerName", "legalStatus", "siret", "legalAddress", "contactEmail", "contactPhone", "vatNote", "insurance", "mediatorName", "mediatorUrl", "hostName", "hostAddress", "cancelPolicy"] as const;
  const data = Object.fromEntries(keys.map((k) => [k, s(fd, k)]));
  const old = await getSetting("legal");
  const [cancelPolicyEn] = await autoEnglish([{ fr: data.cancelPolicy, oldFr: old.cancelPolicy, oldEn: old.cancelPolicyEn }]);
  await saveSetting("legal", { ...data, cancelPolicyEn, updatedAt: new Date().toISOString().slice(0, 10) });
  done("/");
}

export async function saveRules(fd: FormData) {
  await requireAdmin();
  const titles = fd.getAll("ruleTitle").map(String);
  const texts = fd.getAll("ruleText").map(String);
  const fr = titles.map((t, i) => ({ title: t.trim(), text: (texts[i] ?? "").trim() })).filter((r) => r.title || r.text);
  // Traductions déjà faites, retrouvées par texte français identique
  const old = (await getSetting("booking")).rules;
  const known = new Map<string, string>();
  old.forEach((r) => {
    if (r.titleEn) known.set(r.title, r.titleEn);
    if (r.textEn) known.set(r.text, r.textEn);
  });
  const jobs = fr.flatMap((r) => [r.title, r.text]).map((x) => ({ fr: x, oldFr: known.has(x) ? x : null, oldEn: known.get(x) }));
  const en = await autoEnglish(jobs);
  const rules = fr.map((r, i) => ({ ...r, titleEn: en[i * 2], textEn: en[i * 2 + 1] }));
  await saveSetting("booking", { rules });
  done("/");
}


export async function saveFaq(fd: FormData) {
  await requireAdmin();
  const qs = fd.getAll("faqQ").map(String);
  const as = fd.getAll("faqA").map(String);
  const fr = qs.map((q, i) => ({ q: q.trim(), a: (as[i] ?? "").trim() })).filter((x) => x.q && x.a);
  // Traductions déjà faites, retrouvées par texte français identique
  const known = new Map<string, string>();
  (await getSetting("faq")).items.forEach((x) => {
    if (x.qEn) known.set(x.q, x.qEn);
    if (x.aEn) known.set(x.a, x.aEn);
  });
  const en = await autoEnglish(fr.flatMap((x) => [x.q, x.a]).map((x) => ({ fr: x, oldFr: known.has(x) ? x : null, oldEn: known.get(x) })));
  await saveSetting("faq", { items: fr.map((x, i) => ({ ...x, qEn: en[i * 2], aEn: en[i * 2 + 1] })) });
  done("/prestations");
}

// ---------- Fidélité & e-mails
function giftFrom(fd: FormData, prefix: string) {
  return {
    type: s(fd, `${prefix}Type`) === "percent" ? ("percent" as const) : ("amount" as const),
    cents: toCents(fd.get(`${prefix}Cents`)),
    percent: Math.min(100, Math.max(0, n(fd, `${prefix}Percent`))),
    capCents: toCents(fd.get(`${prefix}Cap`)),
  };
}

export async function saveLoyalty(fd: FormData) {
  await requireAdmin();
  const old = await getSetting("loyalty");
  const birthdayLabel = s(fd, "birthdayLabel") || "Ton cadeau d'anniversaire";
  const [birthdayLabelEn] = await autoEnglish([{ fr: birthdayLabel, oldFr: old.birthdayLabel, oldEn: old.birthdayLabelEn }]);
  await saveSetting("loyalty", {
    enabled: b(fd, "enabled"),
    visitsForReward: Math.max(1, n(fd, "visitsForReward", 5)),
    rewardPercent: Math.min(100, Math.max(0, n(fd, "rewardPercent", 50))),
    rewardCapCents: toCents(fd.get("rewardCap")),
    welcome: { ...giftFrom(fd, "welcome"), days: Math.max(1, n(fd, "welcomeDays", 180)) },
    referral: { ...giftFrom(fd, "referral"), days: Math.max(1, n(fd, "referralDays", 365)) },
    birthdayEnabled: b(fd, "birthdayEnabled"),
    birthdayLabel,
    birthdayLabelEn,
    birthday: giftFrom(fd, "birthday"),
    birthdayDaysBefore: n(fd, "birthdayDaysBefore", 30),
    birthdayDaysAfter: n(fd, "birthdayDaysAfter", 15),
  });
  done("/admin/fidelite");
}

export async function saveEmailSettings(fd: FormData) {
  await requireAdmin();
  const old = await getSetting("email");
  const relance3Label = s(fd, "relance3Label");
  const [relance3LabelEn] = await autoEnglish([{ fr: relance3Label, oldFr: old.relance3Label, oldEn: old.relance3LabelEn }]);
  await saveSetting("email", {
    reminderHours: n(fd, "reminderHours", 48),
    confirmNudgeHours: n(fd, "confirmNudgeHours", 4),
    sendFrom: s(fd, "sendFrom") || "08:00",
    sendUntil: s(fd, "sendUntil") || "21:00",
    thanksEnabled: b(fd, "thanksEnabled"),
    relanceEnabled: b(fd, "relanceEnabled"),
    relance1Days: n(fd, "relance1Days", 18),
    relance2Days: n(fd, "relance2Days", 28),
    relance3Days: n(fd, "relance3Days", 45),
    relance3Label,
    relance3LabelEn,
    relance3Cents: toCents(fd.get("relance3")),
    birthdayEmailDays: s(fd, "birthdayEmailDays").split(/[,\s]+/).map(Number).filter((x) => x > 0),
    profileNudgeDays: n(fd, "profileNudgeDays", 7),
  });
  // Adresse qui reçoit les alertes (nouvelle réservation, venue confirmée…)
  await saveSetting("site", { adminEmail: s(fd, "adminEmail") });
  done("/admin/reglages");
}


// ---------- Annonces
export async function saveAnnouncements(items: Announcement[]) {
  await requireAdmin();
  const old = new Map((await getSetting("announcements")).items.map((a) => [a.id, a]));
  const en = await autoEnglish(
    items.flatMap((a) => [
      { fr: a.text.trim().slice(0, 240), oldFr: old.get(a.id)?.text, oldEn: old.get(a.id)?.textEn },
      { fr: a.linkLabel.trim().slice(0, 40), oldFr: old.get(a.id)?.linkLabel, oldEn: old.get(a.id)?.linkLabelEn },
    ]),
  );
  const clean = items.map((a, i) => ({
    id: a.id || crypto.randomUUID(),
    text: a.text.trim().slice(0, 240),
    linkLabel: a.linkLabel.trim().slice(0, 40),
    textEn: en[i * 2],
    linkLabelEn: en[i * 2 + 1],
    linkUrl: a.linkUrl.trim(),
    style: a.style === "popup" ? ("popup" as const) : ("bar" as const),
    bg: /^#[0-9a-f]{6}$/i.test(a.bg) ? a.bg : "#7b0f1f",
    fg: /^#[0-9a-f]{6}$/i.test(a.fg) ? a.fg : "#fbf7f2",
    active: !!a.active,
    startDate: a.startDate || "",
    endDate: a.endDate || "",
  }));
  await saveSetting("announcements", { items: clean });
  done("/");
}

// ---------- Traduction anglaise automatique
/** Traduit d'un coup tous les textes du site qui n'ont pas encore de version anglaise. */
export async function translateAllMissing(): Promise<{ ok: boolean; count: number; error?: string }> {
  await requireAdmin();
  let count = 0;
  const fill = async (pairs: [string, string | undefined | null][]) => {
    const en = await autoEnglish(pairs.map(([fr, oldEn]) => ({ fr, oldFr: fr, oldEn })));
    count += pairs.filter(([fr, oldEn], i) => fr.trim() && !oldEn?.trim() && en[i]).length;
    return en;
  };

  const hero = await getSetting("hero");
  const h = await fill([[hero.eyebrow, hero.eyebrowEn], [hero.title, hero.titleEn], [hero.subtitle, hero.subtitleEn], [hero.ctaLabel, hero.ctaLabelEn]]);
  await saveSetting("hero", { eyebrowEn: h[0], titleEn: h[1], subtitleEn: h[2], ctaLabelEn: h[3] });

  const site = await getSetting("site");
  const st = await fill([
    [site.tagline, site.taglineEn], [site.areaLabel, site.areaLabelEn], [site.accessInfo, site.accessInfoEn],
    [site.aboutTitle, site.aboutTitleEn], [site.aboutText, site.aboutTextEn],
    ...site.gallery.map((g) => [g.caption, g.captionEn] as [string, string | undefined]),
  ]);
  await saveSetting("site", {
    taglineEn: st[0], areaLabelEn: st[1], accessInfoEn: st[2], aboutTitleEn: st[3], aboutTextEn: st[4],
    gallery: site.gallery.map((g, i) => ({ ...g, captionEn: st[5 + i] })),
  });

  const booking = await getSetting("booking");
  const r = await fill(booking.rules.flatMap((x) => [[x.title, x.titleEn], [x.text, x.textEn]] as [string, string | undefined][]));
  await saveSetting("booking", { rules: booking.rules.map((x, i) => ({ ...x, titleEn: r[i * 2], textEn: r[i * 2 + 1] })) });

  const loyalty = await getSetting("loyalty");
  const [birthdayLabelEn] = await fill([[loyalty.birthdayLabel, loyalty.birthdayLabelEn]]);
  await saveSetting("loyalty", { birthdayLabelEn });
  const email = await getSetting("email");
  const [relance3LabelEn] = await fill([[email.relance3Label, email.relance3LabelEn]]);
  await saveSetting("email", { relance3LabelEn });
  const legal = await getSetting("legal");
  const [cancelPolicyEn] = await fill([[legal.cancelPolicy, legal.cancelPolicyEn]]);
  await saveSetting("legal", { cancelPolicyEn });

  const ann = await getSetting("announcements");
  const a = await fill(ann.items.flatMap((x) => [[x.text, x.textEn], [x.linkLabel, x.linkLabelEn]] as [string, string | undefined][]));
  await saveSetting("announcements", { items: ann.items.map((x, i) => ({ ...x, textEn: a[i * 2], linkLabelEn: a[i * 2 + 1] })) });

  const cats = await db.category.findMany();
  const ce = await fill(cats.map((c) => [c.name, c.nameEn]));
  for (const [i, c] of cats.entries()) if (ce[i] !== c.nameEn) await db.category.update({ where: { id: c.id }, data: { nameEn: ce[i] } });
  const services = await db.service.findMany();
  const se = await fill(services.flatMap((x) => [[x.name, x.nameEn], [x.description, x.descriptionEn]] as [string, string][]));
  for (const [i, x] of services.entries()) {
    if (se[i * 2] !== x.nameEn || se[i * 2 + 1] !== x.descriptionEn) {
      await db.service.update({ where: { id: x.id }, data: { nameEn: se[i * 2], descriptionEn: se[i * 2 + 1] } });
    }
  }
  const opts = await db.serviceOption.findMany();
  const oe = await fill(opts.map((o) => [o.name, o.nameEn]));
  for (const [i, o] of opts.entries()) if (oe[i] !== o.nameEn) await db.serviceOption.update({ where: { id: o.id }, data: { nameEn: oe[i] } });

  const media = await db.media.findMany({ where: { caption: { not: "" } } });
  const me = await fill(media.map((m) => [m.caption, m.captionEn]));
  for (const [i, m] of media.entries()) if (me[i] !== m.captionEn) await db.media.update({ where: { id: m.id }, data: { captionEn: me[i] } });
  const allTags = await db.tag.findMany();
  const te = await fill(allTags.map((t) => [t.name, t.nameEn]));
  for (const [i, t] of allTags.entries()) if (te[i] !== t.nameEn) await db.tag.update({ where: { id: t.id }, data: { nameEn: te[i] } });

  done("/");
  // Sans clé, seuls les textes déjà connus (mémoire de traduction) ont pu être remplis.
  if (!count && !translationEnabled()) return { ok: false, count, error: "La clé de traduction (ANTHROPIC_API_KEY) n'est pas encore branchée." };
  return { ok: true, count };
}

// ---------- Codes promo
export async function savePromo(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const code = s(fd, "code").toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) redirect("/admin/codes-promo?erreur=format");
  const other = await db.promoCode.findUnique({ where: { code } });
  if (other && other.id !== id) redirect("/admin/codes-promo?erreur=existe");
  // Un code promo ne doit pas ressembler au code de parrainage d'une cliente
  if (await db.client.findUnique({ where: { referralCode: code }, select: { id: true } })) redirect("/admin/codes-promo?erreur=parrainage");
  const type = s(fd, "type") === "amount" ? "amount" : "percent";
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s(fd, k)) ? parisToUtc(s(fd, k), "12:00") : null);
  const data = {
    code,
    note: s(fd, "note"),
    type,
    percent: Math.min(100, Math.max(0, Math.round(n(fd, "percent")))),
    amountCents: toCents(fd.get("amount")),
    capCents: toCents(fd.get("cap")),
    minTotalCents: toCents(fd.get("minTotal")),
    startsAt: date("startsAt"),
    endsAt: date("endsAt"),
    maxUses: Math.max(0, Math.round(n(fd, "maxUses"))),
    onePerClient: b(fd, "onePerClient"),
    newClientsOnly: b(fd, "newClientsOnly"),
    active: b(fd, "active"),
  };
  if ((type === "percent" && !data.percent) || (type === "amount" && !data.amountCents)) redirect("/admin/codes-promo?erreur=valeur");
  if (id) await db.promoCode.update({ where: { id }, data });
  else await db.promoCode.create({ data });
  done("/admin/codes-promo");
  redirect("/admin/codes-promo?ok=1");
}

/** Supprime un code jamais utilisé ; un code déjà utilisé est seulement désactivé (pour garder l'historique). */
export async function deletePromo(id: string) {
  await requireAdmin();
  const used = await db.booking.count({ where: { promoCodeId: id } });
  if (used) await db.promoCode.update({ where: { id }, data: { active: false } });
  else await db.promoCode.delete({ where: { id } });
  done("/admin/codes-promo");
}

/**
 * « Annoncer sur le site » depuis un code promo : crée une annonce en bandeau, déjà en ligne,
 * qui affiche le code et mène à la réservation, aux dates du code. Ajustable ensuite dans Annonces.
 */
export async function announcePromo(id: string) {
  await requireAdmin();
  const p = await db.promoCode.findUnique({ where: { id } });
  if (!p) redirect("/admin/codes-promo");
  // « -10 % (max 15 €) » / « 10% off (up to €15) »
  const value = (lang: "fr" | "en") =>
    lang === "en"
      ? `${p.type === "percent" ? `${p.percent}%` : euros(p.amountCents, "en")} off${p.type === "percent" && p.capCents ? ` (up to ${euros(p.capCents, "en")})` : ""}`
      : `-${p.type === "percent" ? `${p.percent} %` : euros(p.amountCents)}${p.type === "percent" && p.capCents ? ` (max ${euros(p.capCents)})` : ""}`;
  const end = p.endsAt ? parisParts(p.endsAt).date : "";
  const endFr = p.endsAt ? p.endsAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }) : "";
  const endEn = p.endsAt ? p.endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Paris" }) : "";
  const item: Announcement = {
    id: crypto.randomUUID(),
    text: `${value("fr")} sur ${p.newClientsOnly ? "ton premier rendez-vous" : "ta réservation"} avec le code ${p.code}${endFr ? `, jusqu'au ${endFr}` : ""} ✨`,
    textEn: `${value("en")} ${p.newClientsOnly ? "your first set" : "your booking"} with code ${p.code}${endEn ? `, until ${endEn}` : ""} ✨`,
    linkLabel: "J'en profite",
    linkLabelEn: "Book now",
    linkUrl: "/reserver", // la cliente saisit le code elle-même dans le récapitulatif
    style: "bar",
    bg: "#7b0f1f",
    fg: "#fbf7f2",
    active: true,
    startDate: p.startsAt ? parisParts(p.startsAt).date : "",
    endDate: end,
  };
  const { items } = await getSetting("announcements");
  await saveSetting("announcements", { items: [item, ...items] });
  done("/admin/annonces");
  redirect(`/admin/annonces?code=${p.code}`);
}

// ---------- Réalisations (galerie) et styles
export type MediaPatch = { caption?: string; serviceId?: string | null; tagIds?: string[]; featured?: boolean; published?: boolean };

/** Modifie une réalisation (légende traduite automatiquement). */
export async function updateMedia(id: string, patch: MediaPatch) {
  await requireAdmin();
  const old = await db.media.findUnique({ where: { id } });
  if (!old) return;
  const data: Record<string, unknown> = {};
  if (patch.caption !== undefined) {
    const caption = patch.caption.trim().slice(0, 200);
    const [captionEn] = await autoEnglish([{ fr: caption, oldFr: old.caption, oldEn: old.captionEn }]);
    Object.assign(data, { caption, captionEn });
  }
  if (patch.serviceId !== undefined) data.serviceId = patch.serviceId || null;
  if (patch.featured !== undefined) data.featured = patch.featured;
  if (patch.published !== undefined) data.published = patch.published;
  if (patch.tagIds) data.tags = { set: patch.tagIds.map((t) => ({ id: t })) };
  await db.media.update({ where: { id }, data });
  done("/admin/galerie");
}

/** Action sur plusieurs réalisations d'un coup (après une sélection). */
export async function bulkMedia(
  ids: string[],
  op: { serviceId?: string | null; addTagId?: string; removeTagId?: string; featured?: boolean; published?: boolean },
) {
  await requireAdmin();
  for (const id of ids) {
    const data: Record<string, unknown> = {};
    if (op.serviceId !== undefined) data.serviceId = op.serviceId || null;
    if (op.featured !== undefined) data.featured = op.featured;
    if (op.published !== undefined) data.published = op.published;
    if (op.addTagId) data.tags = { connect: { id: op.addTagId } };
    if (op.removeTagId) data.tags = { disconnect: { id: op.removeTagId } };
    await db.media.update({ where: { id }, data });
  }
  done("/admin/galerie");
}

/** Nouvel ordre de la galerie (liste complète des identifiants, dans l'ordre voulu). */
export async function reorderMedia(ids: string[]) {
  await requireAdmin();
  await db.$transaction(ids.map((id, i) => db.media.update({ where: { id }, data: { position: i } })));
  done("/admin/galerie");
}

/** Supprime des réalisations ET leurs fichiers. */
export async function deleteMedia(ids: string[]) {
  await requireAdmin();
  const { deleteUpload } = await import("@/lib/storage");
  const items = await db.media.findMany({ where: { id: { in: ids } } });
  await db.media.deleteMany({ where: { id: { in: ids } } });
  for (const m of items) {
    await deleteUpload(m.url);
    await deleteUpload(m.thumbUrl);
  }
  done("/admin/galerie");
}

/** Crée ou renomme un style (nom anglais traduit automatiquement). */
export async function saveTag(id: string | null, name: string): Promise<{ ok: boolean; error?: string; tag?: { id: string; name: string } }> {
  await requireAdmin();
  const clean = name.trim().slice(0, 40);
  if (!clean) return { ok: false, error: "Donne un nom au style." };
  const same = await db.tag.findUnique({ where: { name: clean } });
  if (same && same.id !== id) return { ok: false, error: "Ce style existe déjà." };
  const old = id ? await db.tag.findUnique({ where: { id } }) : null;
  const [nameEn] = await autoEnglish([{ fr: clean, oldFr: old?.name, oldEn: old?.nameEn }]);
  const tag = id
    ? await db.tag.update({ where: { id }, data: { name: clean, nameEn } })
    : await db.tag.create({ data: { name: clean, nameEn, position: await db.tag.count() } });
  done("/admin/galerie");
  return { ok: true, tag: { id: tag.id, name: tag.name } };
}

/** Supprime un style (les réalisations restent, sans ce style). */
export async function deleteTag(id: string) {
  await requireAdmin();
  await db.tag.delete({ where: { id } });
  done("/admin/galerie");
}

/** Prépare l'envoi direct d'une vidéo du navigateur vers Supabase (null en local : envoi classique). */
export async function startVideoUpload(ext: string) {
  await requireAdmin();
  const { createDirectUpload, MAX_VIDEO_MB } = await import("@/lib/storage");
  const clean = ext.toLowerCase();
  if (!["mp4", "mov", "webm", "m4v"].includes(clean)) throw new Error("Format vidéo non accepté (mp4, mov, webm)");
  const up = await createDirectUpload(clean);
  return up ? { ...up, maxMb: MAX_VIDEO_MB } : null;
}
