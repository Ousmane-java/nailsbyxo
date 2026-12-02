// Langues du site public. L'admin reste en français.
export type Lang = "fr" | "en";

/** Lien dans la langue courante : lp("en", "/reserver") -> "/en/reserver". */
export function lp(lang: Lang, path: string) {
  if (lang === "fr" || /^(https?:|mailto:|tel:)/.test(path)) return path;
  return path === "/" ? "/en" : path.startsWith("/#") ? `/en${path.slice(1)}` : `/en${path}`;
}

/** Retire le préfixe /en d'un chemin. */
export function stripLang(path: string) {
  return path === "/en" ? "/" : path.startsWith("/en/") ? path.slice(3) : path;
}

export function langOfPath(path: string): Lang {
  return path === "/en" || path.startsWith("/en/") ? "en" : "fr";
}

/** Choisit le texte selon la langue : const t = tr(lang); t("Bonjour", "Hello"). */
export function tr(lang: Lang) {
  return <T,>(fr: T, en: T): T => (lang === "en" ? en : fr);
}

/** Contenu saisi dans l'admin : la version anglaise si elle existe, sinon le français. */
export function pickEn(lang: Lang, fr: string, en?: string | null) {
  return lang === "en" && en?.trim() ? en : fr;
}

export const LOCALE: Record<Lang, string> = { fr: "fr-FR", en: "en-GB" };
