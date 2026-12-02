import "server-only";
import { headers } from "next/headers";
import type { Lang } from "./i18n";

/** Langue de la requête en cours (posée par src/proxy.ts). */
export async function getLang(): Promise<Lang> {
  return (await headers()).get("x-lang") === "en" ? "en" : "fr";
}
