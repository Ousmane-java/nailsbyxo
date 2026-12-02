const fmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const fmtEn = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" });

/** 4000 -> "40 €", 4050 -> "40,50 €" (en anglais : "€40", "€40.50") */
export function euros(cents: number, lang: "fr" | "en" = "fr"): string {
  if (lang === "en") return fmtEn.format(cents / 100).replace(/\.00$/, "");
  const s = fmt.format(cents / 100);
  return s.replace(/,00\s/, " ");
}

/** "40" | "40,5" | "40.50" -> 4050 */
export function toCents(input: FormDataEntryValue | null | undefined): number {
  const n = Number(String(input ?? "0").replace(",", ".").trim());
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
