"use client";

import { useEffect, useState } from "react";

export default function HeroTypePicker({ defaultValue }: { defaultValue: "video" | "image" }) {
  const [v, setV] = useState(defaultValue);
  // Une vidéo envoyée passe le visuel en « Vidéo » ; une image envoyée passe en « Image ».
  useEffect(() => {
    const on = (e: Event) => {
      const { name, url } = (e as CustomEvent<{ name: string; url: string }>).detail;
      if (url && name === "videoUrl") setV("video");
      if (url && name === "imageUrl") setV("image");
    };
    window.addEventListener("media-change", on);
    return () => window.removeEventListener("media-change", on);
  }, []);
  return (
    <div>
      <span className="label">Type de visuel</span>
      <input type="hidden" name="mediaType" value={v} />
      <div className="inline-flex rounded-full border border-line bg-cream p-1">
        {(["video", "image"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setV(t)} className={`rounded-full px-5 py-2 text-sm transition-colors ${v === t ? "bg-bordeaux text-ivory" : ""}`}>
            {t === "video" ? "Vidéo" : "Image"}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-soft">
        {v === "video" ? "La vidéo tourne en boucle, sans son. Si elle est absente, l'image est utilisée." : "Une belle photo plein écran."}
      </p>
    </div>
  );
}
