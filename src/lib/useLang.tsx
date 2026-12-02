"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { langOfPath, lp, tr, type Lang } from "./i18n";

// La langue est donnée par le serveur (en-tête du proxy) : même valeur au rendu serveur et dans le navigateur.
const Ctx = createContext<Lang>("fr");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const pathname = usePathname();
  // /en/... et /... partagent la même mise en page : si Next garde celle de l'autre langue
  // (bouton retour, lien interne), on recharge la page pour que tout soit dans la bonne langue.
  useEffect(() => {
    if (langOfPath(pathname) !== lang) window.location.reload();
  }, [pathname, lang]);
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export function useLang() {
  const lang = useContext(Ctx);
  return { lang, t: tr(lang), l: (path: string) => lp(lang, path) };
}
