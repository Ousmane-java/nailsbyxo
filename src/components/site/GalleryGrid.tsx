"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { GalleryMedia } from "@/lib/gallery";
import { useLang } from "@/lib/useLang";
import Lightbox from "./Lightbox";

gsap.registerPlugin(ScrollTrigger);

type Filter = { id: string; name: string; count: number };

/**
 * Mosaïque de réalisations. Avec `filters`, barre de filtres (prestation + style, combinables),
 * gardés dans l'adresse de la page pour pouvoir partager « Galerie → French ».
 */
export default function GalleryGrid({
  items,
  services = [],
  tags = [],
  filters = false,
  dark = false,
  initialService = "",
  initialTag = "",
  limit,
}: {
  items: GalleryMedia[];
  services?: Filter[];
  tags?: Filter[];
  filters?: boolean;
  dark?: boolean;
  initialService?: string;
  initialTag?: string;
  /** Nombre max. de photos selon l'écran (ex. 4 sur téléphone = 2 rangées pleines, 3 sur ordinateur = 1 rangée). */
  limit?: { mobile: number; desktop: number };
}) {
  const { t } = useLang();
  const [service, setService] = useState(services.some((s) => s.id === initialService) ? initialService : "");
  const [tag, setTag] = useState(tags.some((x) => x.id === initialTag) ? initialTag : "");
  const [open, setOpen] = useState<number | null>(null);
  const [cols, setCols] = useState(2);

  // 2 colonnes sur téléphone, 3 au-delà
  useEffect(() => {
    const mq = matchMedia("(min-width: 768px)");
    const update = () => setCols(mq.matches ? 3 : 2);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const grid = useRef<HTMLDivElement>(null);

  const shown = useMemo(
    () => {
      const list = items.filter((m) => (!service || m.serviceId === service) && (!tag || m.tagIds.includes(tag)));
      return limit ? list.slice(0, cols === 3 ? limit.desktop : limit.mobile) : list;
    },
    [items, service, tag, limit, cols],
  );
  // Mosaïque : chaque photo va dans la colonne la plus courte, dans l'ordre choisi dans l'admin (lecture de gauche à droite)
  const columns = useMemo(() => {
    const out = Array.from({ length: cols }, () => ({ h: 0, list: [] as { m: GalleryMedia; i: number }[] }));
    shown.forEach((m, i) => {
      const c = out.reduce((a, b) => (b.h < a.h ? b : a));
      c.list.push({ m, i });
      c.h += m.h / m.w + 0.06;
    });
    return out;
  }, [shown, cols]);
  const tagNames = useMemo(() => Object.fromEntries(tags.map((x) => [x.id, x.name])), [tags]);

  // Filtres dans l'adresse (sans recharger la page)
  useEffect(() => {
    if (!filters) return;
    const u = new URL(window.location.href);
    if (service) u.searchParams.set("prestation", service);
    else u.searchParams.delete("prestation");
    if (tag) u.searchParams.set("style", tag);
    else u.searchParams.delete("style");
    window.history.replaceState(window.history.state, "", u);
  }, [filters, service, tag]);

  // Apparition des photos au défilement, rejouée à chaque changement de filtre
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const tiles = el.querySelectorAll<HTMLElement>("[data-tile]");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(tiles, { opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.set(tiles, { opacity: 0, y: 40 });
      ScrollTrigger.batch(tiles, {
        start: "top 95%",
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: "expo.out", stagger: 0.07, overwrite: true }),
      });
      ScrollTrigger.refresh();
    }, el);
    return () => ctx.revert();
  }, [shown, cols]);

  const chip = (on: boolean) =>
    `shrink-0 rounded-full border px-4 py-2 text-sm transition-colors ${
      on
        ? dark ? "border-ivory bg-ivory text-ink" : "border-bordeaux bg-bordeaux text-ivory"
        : dark ? "border-ivory/25 hover:border-ivory" : "border-line bg-ivory hover:border-bordeaux"
    }`;

  return (
    <div>
      {filters && (services.length > 0 || tags.length > 0) && (
        <div className="mb-10 space-y-3">
          {services.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              <span className="eyebrow mr-1 shrink-0 text-soft sm:mr-2">{t("Prestation", "Service")}</span>
              <button type="button" className={chip(!service)} onClick={() => setService("")}>
                {t("Toutes", "All")}
              </button>
              {services.map((s) => (
                <button key={s.id} type="button" className={chip(service === s.id)} onClick={() => setService(service === s.id ? "" : s.id)}>
                  {s.name} <span className="opacity-50">{s.count}</span>
                </button>
              ))}
            </div>
          )}
          {tags.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              <span className="eyebrow mr-1 shrink-0 text-soft sm:mr-2">{t("Style", "Style")}</span>
              <button type="button" className={chip(!tag)} onClick={() => setTag("")}>
                {t("Tous", "All")}
              </button>
              {tags.map((x) => (
                <button key={x.id} type="button" className={chip(tag === x.id)} onClick={() => setTag(tag === x.id ? "" : x.id)}>
                  {x.name} <span className="opacity-50">{x.count}</span>
                </button>
              ))}
            </div>
          )}
          <p className="text-sm text-soft" aria-live="polite">
            {shown.length} {shown.length > 1 ? t("réalisations", "pieces") : t("réalisation", "piece")}
            {(service || tag) && (
              <button type="button" className="ml-3 underline" onClick={() => { setService(""); setTag(""); }}>
                {t("Tout voir", "Show all")}
              </button>
            )}
          </p>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="py-16 text-center text-soft">{t("Aucune réalisation avec ces filtres pour l'instant.", "No pieces with these filters yet.")}</p>
      ) : (
        <div ref={grid} className="flex items-start gap-3 sm:gap-4">
          {columns.map((c, k) => (
            <div key={k} className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
              {c.list.map(({ m, i }) => (
                <button
                  key={m.id}
                  data-tile
                  type="button"
                  onClick={() => setOpen(i)}
                  className="group relative block w-full overflow-hidden rounded-3xl bg-bordeaux/20 text-left"
                  style={{ aspectRatio: `${m.w} / ${m.h}` }}
                  aria-label={[m.serviceName, m.caption].filter(Boolean).join(" — ") || t("Voir la réalisation", "View this piece")}
                >
                  {m.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.thumb} alt="" width={m.w} height={m.h} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-1000 group-hover:scale-105" />
                  ) : (
                    <video src={m.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  )}
                  {m.type === "video" && (
                    <span className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-ink/55 text-xs text-ivory backdrop-blur">▶</span>
                  )}
                  {(m.serviceName || m.caption) && (
                    <span className="absolute inset-x-0 bottom-0 translate-y-full bg-gradient-to-t from-black/75 to-transparent p-4 text-ivory transition-transform duration-500 group-hover:translate-y-0">
                      <span className="block font-display text-lg leading-tight">{m.serviceName || m.caption}</span>
                      {m.serviceName && m.caption && <span className="block text-xs text-ivory/75">{m.caption}</span>}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {open !== null && <Lightbox items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} tagNames={tagNames} />}
    </div>
  );
}
