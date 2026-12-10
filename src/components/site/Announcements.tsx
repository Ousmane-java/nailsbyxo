"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Announcement } from "@/lib/settings";
import { useLang } from "@/lib/useLang";
import { pickEn } from "@/lib/i18n";

const seen = (key: string) => {
  try {
    return sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const remember = (key: string) => {
  try {
    sessionStorage.setItem(key, "1");
  } catch {}
};

function Cta({ a, onClick }: { a: Announcement; onClick?: () => void }) {
  const { lang, t, l } = useLang();
  if (!a.linkUrl) return null;
  const label = pickEn(lang, a.linkLabel, a.linkLabelEn) || t("En savoir plus", "Learn more");
  const external = /^https?:/.test(a.linkUrl);
  const cls = "underline decoration-1 underline-offset-4 hover:opacity-80";
  return external ? (
    <a href={a.linkUrl} target="_blank" rel="noreferrer" className={cls} onClick={onClick}>{label}</a>
  ) : (
    <Link href={l(a.linkUrl)} className={cls} onClick={onClick}>{label}</Link>
  );
}

/** Bandeau(x) d'annonce en haut du site. Plusieurs annonces : elles défilent toutes les 5 s. */
export function AnnouncementBar({ items }: { items: Announcement[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const { lang, t } = useLang();
  const visible = items.filter((a) => !hidden.includes(a.id));

  useEffect(() => {
    setHidden(items.filter((a) => seen(`xo-bar-${a.id}`)).map((a) => a.id)); // eslint-disable-line react-hooks/set-state-in-effect
  }, [items]);
  useEffect(() => {
    if (visible.length < 2) return;
    const t = setInterval(() => setI((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, [visible.length]);

  if (!visible.length) return null;
  const a = visible[i % visible.length];
  return (
    <div style={{ background: a.bg, color: a.fg }} className="relative">
      <div key={a.id} className="mx-auto flex min-h-9 max-w-7xl animate-[barIn_.6s_ease-out] items-center justify-center gap-3 px-10 py-2 text-center text-[0.8rem] tracking-[0.04em]">
        <span>{pickEn(lang, a.text, a.textEn)}</span>
        <Cta a={a} />
      </div>
      <button
        onClick={() => {
          remember(`xo-bar-${a.id}`);
          setHidden((h) => [...h, a.id]);
        }}
        className="absolute right-3 top-1/2 -translate-y-1/2 px-2 text-base opacity-70 hover:opacity-100"
        aria-label={t("Fermer l'annonce", "Close announcement")}
      >
        ×
      </button>
      <style>{`@keyframes barIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}

/** Pop-up d'annonce : s'ouvre une fois par visite. */
export function AnnouncementPopup({ items }: { items: Announcement[] }) {
  const [open, setOpen] = useState<Announcement | null>(null);
  const { lang, t } = useLang();

  useEffect(() => {
    const a = items.find((x) => !seen(`xo-pop-${x.id}`));
    if (!a) return;
    const delay = document.documentElement.dataset.intro === "1" ? 4200 : 1500;
    const t = setTimeout(() => setOpen(a), delay);
    return () => clearTimeout(t);
  }, [items]);

  if (!open) return null;
  const close = () => {
    remember(`xo-pop-${open.id}`);
    setOpen(null);
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center" onClick={close}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: open.bg, color: open.fg }}
        className="relative w-full max-w-md animate-[popIn_.6s_cubic-bezier(.2,.8,.2,1)] rounded-[2rem] p-8 text-center shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <button onClick={close} className="absolute right-4 top-3 text-2xl opacity-70 hover:opacity-100" aria-label={t("Fermer", "Close")}>×</button>
        <div className="font-signature text-4xl">Élite Beauté</div>
        <p className="mt-4 font-display text-2xl leading-snug">{pickEn(lang, open.text, open.textEn)}</p>
        {open.linkUrl && (
          <div className="mt-6">
            <Cta a={open} onClick={close} />
          </div>
        )}
      </div>
      <style>{`@keyframes popIn{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}
