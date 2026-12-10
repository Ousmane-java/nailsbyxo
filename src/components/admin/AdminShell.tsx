"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const NAV = [
  { href: "/admin", label: "Tableau de bord", icon: "◇" },
  { href: "/admin/agenda", label: "Agenda", icon: "▦" },
  { href: "/admin/reservations", label: "Réservations", icon: "✦" },
  { href: "/admin/clientes", label: "Clientes", icon: "♡" },
  { href: "/admin/prestations", label: "Prestations", icon: "✧" },
  { href: "/admin/planning", label: "Planning & dispos", icon: "◷" },
  { href: "/admin/accueil", label: "Site & accueil", icon: "❖" },
  { href: "/admin/galerie", label: "Réalisations", icon: "▣" },
  { href: "/admin/annonces", label: "Annonces", icon: "✺" },
  { href: "/admin/fidelite", label: "Fidélité & cadeaux", icon: "♥" },
  { href: "/admin/codes-promo", label: "Codes promo", icon: "%" },
  { href: "/admin/emails", label: "Journal e-mails", icon: "✉" },
  { href: "/admin/reglages", label: "Réglages", icon: "⚙" },
];

export default function AdminShell({ children, logout }: { children: ReactNode; logout: ReactNode }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <div className="min-h-screen bg-cream lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 z-30 border-b border-line bg-ivory lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:block lg:px-6 lg:py-7">
          <Link href="/admin" className="block">
            <div className="font-signature text-4xl leading-none text-bordeaux">Élite Beauté</div>
            <div className="eyebrow mt-1 text-[0.6rem] text-soft">Administration</div>
          </Link>
          <div className="flex items-center gap-4 lg:mt-3 lg:block">
            <Link href="/" target="_blank" className="text-xs text-soft underline lg:inline-block">Voir le site ↗</Link>
            <div className="lg:hidden">{logout}</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:px-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${active(n.href) ? "bg-bordeaux text-ivory" : "text-ink/80 hover:bg-cream"}`}
            >
              <span className="w-4 text-center opacity-70">{n.icon}</span>
              {n.label}
            </Link>
          ))}
          <div className="hidden px-3 pt-6 lg:block">{logout}</div>
          <div className="hidden px-3 pt-8 text-[0.7rem] text-soft lg:block">
            Site par{" "}
            <a href="https://www.wincomconsulting.com/" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-bordeaux">Wincom Consulting</a>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 px-4 py-8 sm:px-8 lg:py-10">{children}</main>
    </div>
  );
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-soft">{sub}</p>}
      </div>
      {actions}
    </div>
  );
}
