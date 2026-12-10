"use client";

import PasswordInput from "@/components/PasswordInput";
import Link from "next/link";
import { useActionState } from "react";
import { adminLogin } from "../actions";

export default function AdminLogin() {
  const [state, action, pending] = useActionState(adminLogin, {});
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bordeaux px-4">
      <form action={action} className="w-full max-w-sm rounded-[2rem] bg-ivory p-8 shadow-2xl">
        <div className="text-center">
          <div className="font-signature text-5xl text-bordeaux">Élite Beauté</div>
          <div className="eyebrow mt-1 text-soft">Administration</div>
        </div>
        <div className="mt-8 space-y-4">
          <label className="block"><span className="label">E-mail</span><input name="email" type="email" required className="field" autoComplete="username" /></label>
          <label className="block"><span className="label">Mot de passe</span><PasswordInput name="password" required autoComplete="current-password" /></label>
          {state.error && <p className="rounded-xl bg-blush px-4 py-2 text-sm text-bordeaux">{state.error}</p>}
          <button disabled={pending} className="btn btn-primary w-full">{pending ? "…" : "Se connecter"}</button>
          <div className="text-center">
            <Link href="/admin/mot-de-passe-oublie" className="text-sm text-soft hover:text-bordeaux">Mot de passe oublié ?</Link>
          </div>
        </div>
      </form>
      <p className="mt-6 text-xs text-ivory/60">
        Site par{" "}
        <a href="https://www.wincomconsulting.com/" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ivory">Wincom Consulting</a>
      </p>
    </div>
  );
}
