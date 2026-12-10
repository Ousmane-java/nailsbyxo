"use client";

import PasswordInput from "@/components/PasswordInput";
import { useActionState } from "react";
import Link from "next/link";
import { login, register, requestPasswordReset, resetPassword, saveProfile, type FormState } from "./actions";
import { months } from "@/lib/time";
import { useLang } from "@/lib/useLang";

function Msg({ s }: { s: FormState }) {
  if (s.error) return <p className="rounded-2xl bg-blush px-4 py-3 text-sm text-bordeaux">{s.error}</p>;
  if (s.ok) return <p className="rounded-2xl bg-ivory px-4 py-3 text-sm text-bordeaux">{s.ok}</p>;
  return null;
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  const { t, l } = useLang();
  return (
    <form action={action} className="space-y-3">
      <label className="block"><span className="label">E-mail</span><input name="email" type="email" required className="field" autoComplete="email" /></label>
      <label className="block"><span className="label">{t("Mot de passe", "Password")}</span><PasswordInput name="password" required autoComplete="current-password" /></label>
      <Msg s={state} />
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : t("Me connecter", "Sign in")}</button>
      <div className="text-center">
        <Link href={l("/compte/mot-de-passe-oublie")} className="text-sm text-soft underline-offset-4 hover:text-bordeaux hover:underline">{t("Mot de passe oublié ?", "Forgot your password?")}</Link>
      </div>
    </form>
  );
}

export function RegisterForm({ email, welcome, referral }: { email?: string; welcome: string; referral?: string }) {
  const [state, action, pending] = useActionState(register, {});
  const { t, l } = useLang();
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">{t("Prénom", "First name")}</span><input name="firstName" required className="field" autoComplete="given-name" /></label>
        <label className="block"><span className="label">E-mail</span><input name="email" type="email" required defaultValue={email} className="field" autoComplete="email" /></label>
      </div>
      <label className="block"><span className="label">{t("Mot de passe (8 caractères min.)", "Password (min. 8 characters)")}</span><PasswordInput name="password" required minLength={8} autoComplete="new-password" /></label>
      <details open={!!referral} className="group text-sm">
        <summary className="cursor-pointer list-none text-soft hover:text-bordeaux [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">+ {t("J'ai un code parrainage", "I have a referral code")}</span>
          <span className="hidden group-open:inline">{t("Code parrainage", "Referral code")}</span>
        </summary>
        <input name="referralCode" defaultValue={referral} className="field mt-2" />
      </details>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="marketing" className="mt-1 h-4 w-4 shrink-0 accent-[var(--bordeaux)]" />
        {t("J'accepte de recevoir les dispos, promos et petites attentions par e-mail.", "I'd like to receive new slots, offers and little treats by e-mail.")}
      </label>
      <Msg s={state} />
      <p className="text-xs text-soft">
        {t("En créant ton espace, tu acceptes la ", "By creating your account, you accept the ")}
        <Link href={l("/confidentialite")} target="_blank" className="underline underline-offset-4">{t("politique de confidentialité", "privacy policy")}</Link>.
      </p>
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : `${t("Créer mon espace", "Create my account")}${welcome ? ` · ${welcome}` : ""}`}</button>
    </form>
  );
}

type Profile = {
  firstName: string; lastName: string; phone: string; instagram: string; nailShape: string; allergies: string;
  birthdayDay: number | null; birthdayMonth: number | null; marketingOptIn: boolean;
};

export function BirthdayFields({ p }: { p: Pick<Profile, "birthdayDay" | "birthdayMonth"> }) {
  const locked = !!p.birthdayMonth;
  const { lang, t } = useLang();
  return (
    <div>
      <span className="label">{t("Mon anniversaire (jour et mois)", "My birthday (day and month)")}</span>
      <div className="grid grid-cols-2 gap-3">
        <select name="birthdayDay" defaultValue={p.birthdayDay ?? ""} disabled={locked} className="field disabled:opacity-60">
          <option value="">{t("Jour", "Day")}</option>
          {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <select name="birthdayMonth" defaultValue={p.birthdayMonth ?? ""} disabled={locked} className="field disabled:opacity-60">
          <option value="">{t("Mois", "Month")}</option>
          {months(lang).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </div>
      {locked && <p className="mt-1 text-xs text-soft">{t("Pour la modifier, écris-nous.", "To change it, message us.")}</p>}
    </div>
  );
}

export function ProfileForm({ p }: { p: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  const { t } = useLang();
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className="block"><span className="label">{t("Prénom", "First name")}</span><input name="firstName" defaultValue={p.firstName} className="field" /></label>
      <label className="block"><span className="label">{t("Nom", "Last name")}</span><input name="lastName" defaultValue={p.lastName} className="field" /></label>
      <label className="block"><span className="label">{t("Téléphone", "Phone")}</span><input name="phone" defaultValue={p.phone} className="field" /></label>
      <label className="block"><span className="label">Instagram</span><input name="instagram" defaultValue={p.instagram} className="field" /></label>
      <div className="sm:col-span-2"><BirthdayFields p={p} /></div>
      <label className="block"><span className="label">{t("Préférences (ongles, cils…)", "Preferences (nails, lashes…)")}</span><input name="nailShape" defaultValue={p.nailShape} placeholder={t("Ongles amande, cils naturels…", "Almond nails, natural lashes…")} className="field" /></label>
      <label className="block"><span className="label">{t("Allergies", "Allergies")}</span><input name="allergies" defaultValue={p.allergies} className="field" /></label>
      <input type="hidden" name="marketingField" value="1" />
      <label className="flex items-start gap-3 text-sm sm:col-span-2">
        <input type="checkbox" name="marketing" defaultChecked={p.marketingOptIn} className="mt-1 h-4 w-4 accent-[var(--bordeaux)]" />
        {t("Je reçois les dispos, promos et petites attentions par e-mail.", "I receive new slots, offers and little treats by e-mail.")}
      </label>
      <div className="sm:col-span-2 space-y-3">
        <Msg s={state} />
        <button disabled={pending} className="btn btn-primary">{pending ? "…" : t("Enregistrer", "Save")}</button>
      </div>
    </form>
  );
}

export function WelcomeForm({ p }: { p: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  const { t } = useLang();
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value="/compte" />
      <input type="hidden" name="firstName" value={p.firstName} />
      <BirthdayFields p={p} />
      <label className="block"><span className="label">{t("Préférences (ongles, cils…)", "Preferences (nails, lashes…)")}</span><input name="nailShape" placeholder={t("Ongles amande, cils naturels…", "Almond nails, natural lashes…")} className="field" /></label>
      <label className="block"><span className="label">{t("Allergies", "Allergies")}</span><input name="allergies" className="field" /></label>
      <label className="block"><span className="label">{t("Instagram (pour te taguer)", "Instagram (so we can tag you)")}</span><input name="instagram" defaultValue={p.instagram} placeholder="@" className="field" /></label>
      <label className="block"><span className="label">{t("Téléphone", "Phone")}</span><input name="phone" defaultValue={p.phone} className="field" /></label>
      <Msg s={state} />
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : t("Enregistrer", "Save")}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  const { t } = useLang();
  if (state.ok) return <Msg s={state} />;
  return (
    <form action={action} className="space-y-4">
      <label className="block"><span className="label">{t("Ton e-mail", "Your e-mail")}</span><input name="email" type="email" required className="field" autoComplete="email" /></label>
      <Msg s={state} />
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : t("Recevoir le lien", "Send me the link")}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword.bind(null, token), {});
  const { t } = useLang();
  return (
    <form action={action} className="space-y-4">
      <label className="block"><span className="label">{t("Nouveau mot de passe (8 caractères min.)", "New password (min. 8 characters)")}</span><PasswordInput name="password" required minLength={8} autoComplete="new-password" /></label>
      <label className="block"><span className="label">{t("Confirme-le", "Confirm it")}</span><PasswordInput name="confirm" required minLength={8} autoComplete="new-password" /></label>
      <Msg s={state} />
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : t("Enregistrer et me connecter", "Save and sign in")}</button>
    </form>
  );
}
