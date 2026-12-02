"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Cherry from "./Cherry";

gsap.registerPlugin(ScrollTrigger);

import { useLang } from "@/lib/useLang";

// Mots mis en valeur (italique cerise)
const ACCENT = new Set(["toi", "audacieux", "détail.", "you", "boldest", "detail."]);
const TEXT = {
  fr: "Tes mains racontent qui tu es. Ici, chaque pose est pensée pour toi — des teintes naturelles les plus délicates au nail art le plus audacieux, avec la précision du gel et l'amour du détail.",
  en: "Your hands tell your story. Here, every set is designed for you — from the most delicate natural shades to the boldest nail art, with the precision of gel and a love of detail.",
};

/** Manifeste : les mots s'allument un par un au rythme du scroll. */
export default function Manifesto({ facts }: { facts: string[] }) {
  const root = useRef<HTMLElement>(null);
  const { lang, t } = useLang();

  useEffect(() => {
    const el = root.current!;
    const words = el.querySelectorAll<HTMLElement>(".m-word");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(words, { opacity: 1 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { opacity: 0.12, filter: "blur(3px)" },
        {
          opacity: 1,
          filter: "blur(0px)",
          stagger: 0.08,
          ease: "none",
          scrollTrigger: { trigger: el.querySelector(".m-text"), start: "top 80%", end: "bottom 45%", scrub: 0.6 },
        },
      );
      gsap.fromTo(".m-cherry", { rotate: -25, y: 30 }, {
        rotate: 15, y: -30, ease: "none",
        scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
      });
      gsap.fromTo(".m-line", { scaleX: 0 }, {
        scaleX: 1, ease: "none",
        scrollTrigger: { trigger: el.querySelector(".m-text"), start: "top 80%", end: "bottom 45%", scrub: 0.6 },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} className="relative overflow-hidden bg-ivory py-24 md:py-40">
      <Cherry className="m-cherry pointer-events-none absolute -right-6 top-10 h-28 w-28 opacity-90 sm:right-[8%] sm:h-40 sm:w-40" />
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="eyebrow mb-8 flex items-center gap-4 text-cherry">
          <span>{t("Manifeste", "Manifesto")}</span>
          <span className="m-line h-px flex-1 origin-left bg-cherry/40" />
        </div>
        <p className="m-text font-display text-[2.1rem] leading-[1.12] text-ink sm:text-6xl lg:text-[4.6rem]">
          {TEXT[lang].split(" ").map((w, i) => (
            <span key={i} className={`m-word inline-block ${ACCENT.has(w) ? "font-signature px-1 text-bordeaux" : ""}`}>
              {w}&nbsp;
            </span>
          ))}
        </p>
        <div className="mt-16 grid gap-px overflow-hidden rounded-[2rem] border border-line bg-line sm:grid-cols-3">
          {facts.map((f, i) => (
            <div key={f} data-reveal="up" data-delay={String(i * 0.1)} className="flex items-center gap-4 bg-cream px-7 py-6">
              <span className="font-signature text-4xl text-cherry">{i + 1}</span>
              <span className="font-display text-xl">{f}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
