"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { useLang } from "@/lib/useLang";
import { lp, stripLang } from "@/lib/i18n";

/** FR | EN : même page dans l'autre langue. */
function LangSwitch({ path, className = "" }: { path: string; className?: string }) {
  const { lang } = useLang();
  return (
    <div className={`flex items-center gap-1 text-[0.72rem] tracking-[0.14em] ${className}`}>
      {(["fr", "en"] as const).map((x, i) => (
        <span key={x} className="flex items-center gap-1">
          {i > 0 && <span className="opacity-40">/</span>}
          {/* Vrai lien (rechargement complet) : toute la page change de langue d'un coup. */}
          <a
            href={lp(x, path)}
            hrefLang={x}
            aria-current={x === lang ? "true" : undefined}
            className={x === lang ? "font-medium underline underline-offset-4" : "opacity-60 hover:opacity-100"}
          >
            {x.toUpperCase()}
          </a>
        </span>
      ))}
    </div>
  );
}

export default function Header({ loggedIn, bar }: { loggedIn: boolean; bar?: ReactNode }) {
  const pathname = usePathname();
  const path = stripLang(pathname);
  const { t, l } = useLang();
  const LINKS = [
    { href: "/prestations", label: t("Prestations", "Services") },
    { href: "/galerie", label: t("Galerie", "Gallery") },
    { href: "/regles", label: t("Infos & règles", "Info & policies") },
    { href: "/compte", label: t("Mon espace", "My account") },
  ];
  const overHero = path === "/";
  const [scrolled, setScrolled] = useState(false);
  // Le menu se ferme tout seul en changeant de page : il est lié au chemin où il a été ouvert.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setOpenOn((typeof v === "function" ? v(open) : v) ? pathname : null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    if (open) {
      gsap.set(el, { display: "flex" });
      gsap.fromTo(el, { clipPath: "circle(0% at 92% 4%)" }, { clipPath: "circle(150% at 92% 4%)", duration: 0.9, ease: "expo.inOut" });
      gsap.fromTo(el.querySelectorAll(".m-link"), { yPercent: 120 }, { yPercent: 0, stagger: 0.07, duration: 0.9, ease: "expo.out", delay: 0.35 });
    } else {
      gsap.to(el, { clipPath: "circle(0% at 92% 4%)", duration: 0.6, ease: "expo.inOut", onComplete: () => void gsap.set(el, { display: "none" }) });
    }
  }, [open]);

  const light = overHero && !scrolled && !open;

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 transition-all ${open ? "z-[60]" : "z-50"} duration-500 ${
          light ? "text-ivory" : "text-ink"
        } ${scrolled && !open ? "bg-cream/80 shadow-[0_1px_0_var(--line)] backdrop-blur-md" : ""} ${!overHero && !scrolled && !open ? "bg-cream" : ""}`}
      >
        {!open && bar}
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-8">
          <Link href={l("/")} className="group relative z-[60] flex items-baseline gap-2" aria-label={t("Accueil Élite Beauté Paris", "Élite Beauté Paris home")}>
            <span className={`whitespace-nowrap font-display text-sm tracking-[0.42em] ${open ? "text-ivory" : ""}`}>ÉLITE BEAUTÉ PARIS</span>
          </Link>
          <nav className="hidden items-center gap-8 lg:flex">
            {LINKS.map((x) => (
              <Link key={x.href} href={l(x.href)} className="group relative text-[0.82rem] tracking-[0.12em] uppercase">
                {x.href === "/compte" && loggedIn ? `${x.label} ♥` : x.label}
                <span className="absolute -bottom-1 left-0 h-px w-0 bg-current transition-all duration-500 group-hover:w-full" />
              </Link>
            ))}
            <LangSwitch path={path} />
            <Link href={l("/reserver")} className={`btn btn-sm ${light ? "border border-ivory/70 text-ivory hover:bg-ivory hover:text-bordeaux" : "btn-primary"}`}>
              {t("Réserver", "Book")}
            </Link>
          </nav>
          {!open && <LangSwitch path={path} className="ml-auto mr-2 lg:hidden" />}
          <button
            onClick={() => setOpen((v) => !v)}
            className={`relative z-[60] flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden ${open ? "text-ivory" : ""}`}
            aria-label={open ? t("Fermer le menu", "Close menu") : t("Ouvrir le menu", "Open menu")}
            aria-expanded={open}
          >
            <span className={`h-[1.5px] w-6 rounded-full bg-current transition-transform duration-500 ${open ? "translate-y-[7.5px] rotate-45" : ""}`} />
            <span className={`h-[1.5px] w-6 rounded-full bg-current transition-opacity duration-300 ${open ? "opacity-0" : ""}`} />
            <span className={`h-[1.5px] w-6 rounded-full bg-current transition-transform duration-500 ${open ? "-translate-y-[7.5px] -rotate-45" : ""}`} />
          </button>
        </div>
      </header>

      <div ref={menu} className="fixed inset-0 z-[55] hidden flex-col justify-between bg-bordeaux px-6 pb-10 pt-28 text-ivory lg:hidden">
        <nav className="flex flex-col gap-3">
          {[{ href: "/", label: t("Accueil", "Home") }, ...LINKS, { href: "/reserver", label: t("Réserver", "Book") }].map((x) => (
            <div key={x.href} className="overflow-hidden">
              <Link href={l(x.href)} onClick={() => setOpen(false)} className="m-link font-display block text-5xl">
                {x.label}
              </Link>
            </div>
          ))}
        </nav>
        <div className="flex items-end justify-between">
          <div className="font-signature text-5xl text-blush">Élite Beauté</div>
          <LangSwitch path={path} className="pb-3 text-sm" />
        </div>
      </div>
    </>
  );
}
