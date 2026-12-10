"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import type { GalleryMedia } from "@/lib/gallery";
import { useLang } from "@/lib/useLang";

type Lenis = { stop: () => void; start: () => void };

/** Réalisation en grand : flèches, clavier, glisser du doigt, vidéo, « Réserver ce look ». */
export default function Lightbox({
  items,
  index,
  onIndex,
  onClose,
  tagNames = {},
  bookable = true,
}: {
  items: GalleryMedia[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  tagNames?: Record<string, string>;
  bookable?: boolean;
}) {
  const { t, l } = useLang();
  const m = items[index];
  const box = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const count = items.length;
  const go = (d: number) => count > 1 && onIndex((index + d + count) % count);

  // Ouverture : page figée derrière, focus pour le clavier, apparition douce
  useEffect(() => {
    const lenis = (window as unknown as { __lenis?: Lenis }).__lenis;
    lenis?.stop();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    if (box.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(box.current, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" });
    }
    return () => {
      document.body.style.overflow = prev;
      lenis?.start();
    };
  }, []);

  // Changement de photo
  useEffect(() => {
    if (media.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(media.current, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.45, ease: "expo.out" });
    }
  }, [index]);

  // Précharge les voisines pour un défilement instantané
  useEffect(() => {
    for (const d of [1, -1]) {
      const n = items[(index + d + count) % count];
      if (n?.type === "image") new Image().src = n.url;
    }
  }, [index, items, count]);

  if (!m) return null;
  const tags = m.tagIds.map((id) => tagNames[id]).filter(Boolean);

  // Rendue directement dans <body> : un parent animé (transform) casserait le plein écran.
  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={t("Réalisation", "Work")}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const s = touch.current;
        touch.current = null;
        if (!s) return;
        const dx = e.changedTouches[0].clientX - s.x;
        const dy = e.changedTouches[0].clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) onClose();
      }}
      className="fixed inset-0 z-[90] flex flex-col bg-[#120a0b]/95 text-ivory outline-none backdrop-blur-md"
    >
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <span className="text-xs tracking-[0.2em] text-ivory/60">
          {index + 1} / {count}
        </span>
        <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full text-3xl leading-none hover:bg-ivory/10" aria-label={t("Fermer", "Close")}>
          ×
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16" onClick={onClose}>
        <div ref={media} className="flex h-full w-full items-center justify-center" onClick={(e) => e.stopPropagation()}>
          {m.type === "video" ? (
            <video key={m.id} src={m.url} poster={m.thumb || undefined} className="max-h-full max-w-full rounded-2xl" autoPlay muted loop playsInline controls />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={m.id} src={m.url} alt={m.caption || m.serviceName || "Élite Beauté Paris"} className="max-h-full max-w-full rounded-2xl object-contain" />
          )}
        </div>
        {count > 1 && (
          <>
            <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/10 text-xl hover:bg-ivory/20 sm:flex" aria-label={t("Précédente", "Previous")}>
              ←
            </button>
            <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/10 text-xl hover:bg-ivory/20 sm:flex" aria-label={t("Suivante", "Next")}>
              →
            </button>
          </>
        )}
      </div>

      <div className="flex flex-col items-start gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="min-w-0">
          {m.serviceName && <div className="font-display text-2xl leading-tight sm:text-3xl">{m.serviceName}</div>}
          {m.caption && <p className="mt-1 text-sm text-ivory/75">{m.caption}</p>}
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((x) => (
                <span key={x} className="rounded-full border border-ivory/25 px-2.5 py-0.5 text-[0.7rem] text-ivory/80">{x}</span>
              ))}
            </div>
          )}
        </div>
        {bookable && m.serviceId && (
          <Link href={l(`/reserver?prestation=${m.serviceId}`)} onClick={onClose} className="btn shrink-0 bg-ivory text-bordeaux hover:bg-blush">
            {t("Réserver ce look", "Book this look")} →
          </Link>
        )}
      </div>
    </div>,
    document.body,
  );
}
