"use client";

import { useState } from "react";
import type { GalleryMedia } from "@/lib/gallery";
import { useLang } from "@/lib/useLang";
import Cherry from "./Cherry";
import Lightbox from "./Lightbox";

/**
 * Photo d'une prestation : sa photo principale (ou sa 1re réalisation), et au clic toutes ses réalisations en grand.
 * Sans photo : un fond aux couleurs du site, jamais un cadre vide.
 */
export default function ServicePhotos({
  cover,
  items,
  name,
  className = "h-24 w-24",
  showCount = true,
}: {
  cover?: string | null;
  items: GalleryMedia[];
  name: string;
  className?: string;
  showCount?: boolean;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState<number | null>(null);
  const src = cover || items[0]?.thumb || "";
  const count = items.length;

  const inner = src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover/photo:scale-110" />
  ) : (
    <span className="flex h-full w-full items-center justify-center bg-[linear-gradient(160deg,#7b0f1f,#2a1d1d)]">
      <Cherry className="h-1/3 w-1/3 opacity-70" />
    </span>
  );

  if (!count) return <span className={`group/photo relative block shrink-0 overflow-hidden rounded-2xl ${className}`}>{inner}</span>;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(0);
        }}
        className={`group/photo relative block shrink-0 overflow-hidden rounded-2xl ${className}`}
        aria-label={t(`Voir les réalisations : ${name}`, `See the work: ${name}`)}
      >
        {inner}
        {showCount && (
          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-ink/65 px-2 py-0.5 text-[0.65rem] text-ivory backdrop-blur">
            ◫ {count}
          </span>
        )}
      </button>
      {open !== null && <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} bookable={false} />}
    </>
  );
}
