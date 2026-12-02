import Link from "next/link";
import type { ReactNode } from "react";
import SectionTitle from "./SectionTitle";
import { getLang } from "@/lib/i18n-server";
import { LOCALE, lp, tr } from "@/lib/i18n";

export type LegalSection = { id: string; title: string; body: ReactNode };


/** Gabarit commun des pages légales : sommaire collant sur ordinateur, articles numérotés. */
export default async function LegalPage({
  current,
  eyebrow,
  title,
  script,
  intro,
  updatedAt,
  sections,
}: {
  current: string;
  eyebrow: string;
  title: string;
  script: string;
  intro: ReactNode;
  updatedAt: string;
  sections: LegalSection[];
}) {
  const lang = await getLang();
  const t = tr(lang);
  const PAGES = [
    { href: "/mentions-legales", label: t("Mentions légales", "Legal notice") },
    { href: "/cgv", label: t("CGV", "Terms of sale") },
    { href: "/confidentialite", label: t("Confidentialité", "Privacy") },
  ];
  const date = new Date(`${updatedAt}T12:00:00Z`).toLocaleDateString(LOCALE[lang], { dateStyle: "long", timeZone: "UTC" });
  return (
    <div className="pb-24 pt-32 sm:pt-40">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <SectionTitle eyebrow={eyebrow} title={title} script={script} />
        <div data-reveal="up" className="mt-6 max-w-2xl text-soft">{intro}</div>
        <p data-reveal="fade" className="mt-3 text-xs uppercase tracking-[0.18em] text-soft">{t("Mise à jour le", "Updated")} {date}</p>
        {lang === "en" && (
          <p data-reveal="fade" className="mt-2 text-xs text-soft">
            English translation provided for convenience. In case of any discrepancy, the{" "}
            <Link href={current} className="underline underline-offset-4">French version</Link> prevails.
          </p>
        )}

        <div className="mt-14 grid gap-10 lg:grid-cols-[230px_1fr] lg:gap-16">
          <aside className="min-w-0">
            <nav className="space-y-6 lg:sticky lg:top-28">
              <div className="flex flex-wrap gap-2">
                {PAGES.map((p) => (
                  <Link
                    key={p.href}
                    href={lp(lang, p.href)}
                    className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${p.href === current ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-ivory hover:border-bordeaux"}`}
                  >
                    {p.label}
                  </Link>
                ))}
              </div>
              <ol className="hidden space-y-2 text-sm lg:block">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex gap-3 text-soft transition-colors hover:text-bordeaux">
                      <span className="w-5 shrink-0 text-cherry">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <div className="min-w-0 space-y-5">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} data-reveal="up" className="card scroll-mt-28 p-6 sm:p-8">
                <div className="flex items-baseline gap-4">
                  <span className="font-signature text-3xl text-cherry">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="font-display text-2xl sm:text-3xl">{s.title}</h2>
                </div>
                <div className="legal mt-4 space-y-3 leading-relaxed text-ink/80">{s.body}</div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Valeur saisie dans l'admin, ou mention discrète si elle manque encore. */
export function V({ v, en }: { v: string; en?: boolean }) {
  return v ? <>{v}</> : <span className="text-soft">{en ? "[to be completed]" : "[à compléter]"}</span>;
}
