"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestAdminReset } from "../actions";

export default function AdminForgot() {
  const [state, action, pending] = useActionState(requestAdminReset, {});
  return (
    <div className="flex min-h-screen items-center justify-center bg-bordeaux px-4">
      <div className="w-full max-w-sm rounded-[2rem] bg-ivory p-8 shadow-2xl">
        <div className="text-center">
          <div className="font-signature text-5xl text-bordeaux">Élite Beauté</div>
          <div className="eyebrow mt-1 text-soft">Mot de passe oublié</div>
        </div>
        {state.ok ? (
          <p className="mt-8 rounded-xl bg-cream px-4 py-3 text-sm text-bordeaux">{state.ok}</p>
        ) : (
          <form action={action} className="mt-8 space-y-4">
            <label className="block"><span className="label">E-mail de connexion</span><input name="email" type="email" required className="field" autoComplete="username" /></label>
            <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : "Recevoir le lien"}</button>
          </form>
        )}
        <div className="mt-5 text-center">
          <Link href="/admin/connexion" className="text-sm text-soft hover:text-bordeaux">← Connexion</Link>
        </div>
      </div>
    </div>
  );
}
