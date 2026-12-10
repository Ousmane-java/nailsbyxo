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
import { endClientSession, getClient, startClientSession } from "@/lib/session";
import { activateAccount, findOrCreateClient, grantMarketing, normEmail } from "@/lib/clients";
import { getLang } from "@/lib/i18n-server";
import { lp, tr } from "@/lib/i18n";

async function i18n() {
  const lang = await getLang();
  return { lang, t: tr(lang), l: (p: string) => lp(lang, p) };
}

export type FormState = { error?: string; ok?: string };

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const { t, l } = await i18n();
  const email = normEmail(String(fd.get("email") ?? ""));
  const password = String(fd.get("password") ?? "");
  const key = `client:${email}`;
  const wait = await lockedMinutes(key);
  if (wait) return { error: t(`Trop d'essais. Réessaie dans ${wait} min.`, `Too many attempts. Try again in ${wait} min.`) };
  const client = await db.client.findUnique({ where: { email } });
  if (!client?.passwordHash || !(await bcrypt.compare(password, client.passwordHash))) {
    await loginFailed(key);
    return { error: t("E-mail ou mot de passe incorrect", "Incorrect e-mail or password") };
  }
  await loginOk(key);
  await startClientSession(client.id);
  redirect(l("/compte"));
}

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const { lang, t, l } = await i18n();
  const firstName = String(fd.get("firstName") ?? "").trim();
  const email = normEmail(String(fd.get("email") ?? ""));
  const password = String(fd.get("password") ?? "");
  if (!firstName) return { error: t("Ton prénom est requis", "Your first name is required") };
  if (!/\S+@\S+\.\S+/.test(email)) return { error: t("E-mail invalide", "Invalid e-mail") };
  if (password.length < 8) return { error: t("Mot de passe : 8 caractères minimum", "Password: at least 8 characters") };
  const existing = await db.client.findUnique({ where: { email } });
  if (existing?.passwordHash) return { error: t("Un espace existe déjà avec cet e-mail, connecte-toi 🤍", "An account already exists with this e-mail, please sign in 🤍") };

  const client = await findOrCreateClient({ email, firstName, referralCode: String(fd.get("referralCode") ?? "") });
  await db.client.update({ where: { id: client.id }, data: { lang } });
  if (fd.get("marketing") === "on") await grantMarketing(client.id);
  await activateAccount(client.id, password);
  await startClientSession(client.id);
  redirect(l("/compte/bienvenue"));
}

export async function logout() {
  const { l } = await i18n();
  await endClientSession();
  redirect(l("/compte"));
}

export async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { t, l } = await i18n();
  const client = await getClient();
  if (!client) redirect(l("/compte"));
  const day = Number(fd.get("birthdayDay")) || null;
  const month = Number(fd.get("birthdayMonth")) || null;
  if ((day && !month) || (!day && month)) return { error: t("Indique le jour et le mois de ton anniversaire", "Enter the day and month of your birthday") };
  if (day && month && new Date(Date.UTC(2024, month - 1, day)).getUTCMonth() !== month - 1) {
    return { error: t("Cette date n'existe pas", "This date doesn't exist") };
  }
  const marketing = fd.get("marketing") === "on";
  // Seuls les champs présents dans le formulaire sont modifiés
  const f = (k: string) => (fd.has(k) ? String(fd.get(k)).trim() : undefined);
  await db.client.update({
    where: { id: client.id },
    data: {
      firstName: f("firstName") || undefined,
      lastName: f("lastName"),
      phone: f("phone"),
      instagram: f("instagram"),
      nailShape: f("nailShape"),
      allergies: f("allergies"),
      // L'anniversaire ne se modifie qu'une fois renseigné (évite les cadeaux à répétition)
      ...(client.birthdayMonth ? {} : { birthdayDay: day, birthdayMonth: month }),
      ...(fd.has("marketingField")
        ? marketing !== client.marketingOptIn
          ? marketing
            ? { marketingOptIn: true, marketingOptInAt: new Date(), marketingOptOutAt: null }
            : { marketingOptIn: false, marketingOptOutAt: new Date() }
          : {}
        : {}),
    },
  });
  revalidatePath("/compte");
  const next = String(fd.get("next") ?? "");
  if (next.startsWith("/")) redirect(l(next));
  return { ok: t("C'est enregistré 🤍", "Saved 🤍") };
}

// ---------- Mot de passe oublié
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  const { lang, t } = await i18n();
  const email = normEmail(String(fd.get("email") ?? ""));
  const ok = {
    ok: t(
      "Si un espace existe avec cet e-mail, tu vas recevoir un lien pour choisir un nouveau mot de passe 💌",
      "If an account exists with this e-mail, you'll receive a link to choose a new password 💌",
    ),
  };
  if (!/\S+@\S+\.\S+/.test(email)) return { error: t("E-mail invalide", "Invalid e-mail") };
  const client = await db.client.findUnique({ where: { email } });
  if (!client?.passwordHash) return ok; // même réponse : on ne révèle pas qui a un compte
  const token = randomBytes(32).toString("base64url");
  await db.client.update({
    where: { id: client.id },
    data: { resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + 3600000) },
  });
  await sendEmail({
    kind: "PASSWORD_RESET",
    to: client.email,
    ...T.passwordReset({ ...client, lang }, `${SITE_URL}${lang === "en" ? "/en" : ""}/compte/reinitialiser/${token}`),
    clientId: client.id,
  });
  return ok;
}

export async function resetPassword(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const { t, l } = await i18n();
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: t("8 caractères minimum", "At least 8 characters") };
  if (password !== String(fd.get("confirm") ?? "")) return { error: t("Les deux mots de passe ne sont pas identiques", "The two passwords don't match") };
  const client = await db.client.findUnique({ where: { resetTokenHash: hashToken(token) } });
  if (!client || !client.resetExpiresAt || client.resetExpiresAt < new Date()) {
    return { error: t("Ce lien a expiré. Refais une demande depuis « Mot de passe oublié ».", "This link has expired. Request a new one from “Forgot password”.") };
  }
  await db.client.update({
    where: { id: client.id },
    data: { passwordHash: await bcrypt.hash(password, 10), resetTokenHash: null, resetExpiresAt: null },
  });
  await startClientSession(client.id);
  redirect(l("/compte"));
}
