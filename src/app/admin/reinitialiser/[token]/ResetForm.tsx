"use client";

import { useActionState } from "react";
import PasswordInput from "@/components/PasswordInput";
import { resetAdminPassword } from "../../actions";

export default function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetAdminPassword.bind(null, token), {});
  return (
    <form action={action} className="mt-8 space-y-4">
      <label className="block"><span className="label">Nouveau mot de passe (10 caractères min.)</span><PasswordInput name="password" required minLength={10} autoComplete="new-password" /></label>
      <label className="block"><span className="label">Confirme-le</span><PasswordInput name="confirm" required minLength={10} autoComplete="new-password" /></label>
      {state.error && <p className="rounded-xl bg-blush px-4 py-2 text-sm text-bordeaux">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : "Enregistrer et me connecter"}</button>
    </form>
  );
}
