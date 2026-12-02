"use client";

import PasswordInput from "@/components/PasswordInput";
import { useActionState } from "react";
import { changePassword } from "../../actions";

export default function PasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="block sm:col-span-2"><span className="label">E-mail de connexion</span><input name="email" type="email" defaultValue={email} className="field" autoComplete="username" /></label>
      <label className="block"><span className="label">Mot de passe actuel</span><PasswordInput name="current" required autoComplete="current-password" /></label>
      <label className="block"><span className="label">Nouveau mot de passe (10 caractères min.)</span><PasswordInput name="next" required minLength={10} autoComplete="new-password" /></label>
      {state.error && <p className="sm:col-span-2 rounded-xl bg-blush px-4 py-2 text-sm text-bordeaux">{state.error}</p>}
      {state.ok && <p className="sm:col-span-2 rounded-xl bg-cream px-4 py-2 text-sm text-bordeaux">{state.ok}</p>}
      <div><button disabled={pending} className="btn btn-primary btn-sm">{pending ? "…" : "Mettre à jour"}</button></div>
    </form>
  );
}
