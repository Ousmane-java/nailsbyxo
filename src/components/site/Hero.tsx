"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { HeroSettings } from "@/lib/settings";
import Magnetic from "../motion/Magnetic";
import Cherry from "./Cherry";
import { useLang } from "@/lib/useLang";
import { pickEn } from "@/lib/i18n";

gsap.registerPlugin(ScrollTrigger);

/** Héros plein écran : vidéo OU image choisie dans l'admin, titre qui se lève mot par mot, signature qui s'écrit. */
export default function Hero({ hero }: { hero: HeroSettings }) {
  const root = useRef<HTMLElement>(null);
  const { lang, t, l } = useLang();
  const tx = {
    eyebrow: pickEn(lang, hero.eyebrow, hero.eyebrowEn),
    title: pickEn(lang, hero.title, hero.titleEn),
    subtitle: pickEn(lang, hero.subtitle, hero.subtitleEn),
    cta: pickEn(lang, hero.ctaLabel, hero.ctaLabelEn),
  };
  const hasVideo = !!hero.videoUrl && (hero.mediaType === "video" || !hero.imageUrl);
  const image = hero.imageUrl || hero.posterUrl;

  useEffect(() => {
    const el = root.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(el.querySelectorAll(".h-anim"), { opacity: 1 });
      return;
    }
    const delay = document.documentElement.dataset.intro === "1" ? 2.6 : 0.15;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay });
      tl.fromTo(".h-media", { scale: 1.25 }, { scale: 1, duration: 2.6, ease: "expo.out" }, 0)
        .fromTo(".h-eyebrow", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1, ease: "power3.out" }, 0.3)
        .fromTo(".h-word", { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, stagger: 0.08, duration: 1.3, ease: "expo.out" }, 0.4)
        .fromTo(".h-sign", { clipPath: "inset(0 100% 0 0)", opacity: 1 }, { clipPath: "inset(0 0% 0 0)", duration: 1.6, ease: "power2.inOut" }, 0.9)
        .fromTo(gsap.utils.toArray<HTMLElement>(".h-sub"), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1, ease: "power3.out" }, 1.2)
        .fromTo(".h-cta", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1, ease: "power3.out" }, 1.35)
        .fromTo(".h-scroll", { opacity: 0 }, { opacity: 1, duration: 1 }, 1.8);
      gsap.to(".h-media", { yPercent: 18, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".h-content", { yPercent: -25, opacity: 0, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "70% top", scrub: true } });
    }, el);
    return () => ctx.revert();
  }, []);

  const words = tx.title.split(" ");

  return (
    <section ref={root} className="relative h-[100svh] min-h-[600px] overflow-hidden bg-bordeaux text-ivory">
      <div className="h-media absolute inset-0 will-change-transform">
        {hasVideo ? (
          <video
            className="h-full w-full object-cover"
            src={hero.videoUrl}
            poster={hero.posterUrl || undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
          />
        ) : image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="relative h-full w-full bg-[radial-gradient(ellipse_at_30%_20%,#b0162e_0%,#7b0f1f_45%,#3d0710_100%)]">
            <Cherry className="floaty absolute right-[12%] top-[22%] h-24 w-24 opacity-80 sm:h-36 sm:w-36" />
            <Cherry className="floaty absolute bottom-[18%] left-[8%] h-14 w-14 opacity-50 [animation-delay:-2s]" />
          </div>
        )}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60" />
      <div className="absolute inset-0 bg-[#2a0a0f]" style={{ opacity: hero.overlay / 100 }} />

      <div className="h-content relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-24 sm:px-8 sm:pb-28">
        <div className="h-eyebrow h-anim eyebrow mb-5 text-blush opacity-0">{tx.eyebrow}</div>
        <h1 className="font-display max-w-4xl text-[2.9rem] leading-[0.98] sm:text-7xl lg:text-[6.2rem]">
          {words.map((w, i) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
              <span className="h-word inline-block will-change-transform">{w}&nbsp;</span>
            </span>
          ))}
        </h1>
        <div className="h-sign h-anim font-signature -mt-1 ml-1 text-5xl text-blush opacity-0 sm:-mt-3 sm:text-7xl" style={{ clipPath: "inset(0 100% 0 0)" }}>
          Élite Beauté
        </div>
        {tx.subtitle && <p className="h-sub h-anim mt-6 max-w-md font-display text-xl text-ivory/85 opacity-0 sm:text-2xl">{tx.subtitle}</p>}
        <div className="h-cta h-anim mt-8 flex flex-wrap items-center gap-4 opacity-0">
          <Magnetic>
            <Link href={l("/reserver")} className="btn bg-ivory px-8 py-4 text-bordeaux hover:bg-blush">
              {tx.cta}
              <span aria-hidden>→</span>
            </Link>
          </Magnetic>
          <Link href={l("/prestations")} className="text-sm tracking-[0.14em] uppercase text-ivory/85 underline-offset-8 hover:underline">
            {t("Voir les tarifs", "See prices")}
          </Link>
        </div>
      </div>

      <div className="h-scroll pointer-events-none absolute bottom-6 right-4 z-10 flex items-center gap-3 text-[0.65rem] uppercase tracking-[0.3em] text-ivory/70 opacity-0 sm:right-8">
        Scroll
        <span className="relative h-10 w-px overflow-hidden bg-ivory/25">
          <span className="absolute inset-x-0 top-0 h-1/2 animate-[scrollLine_1.8s_ease-in-out_infinite] bg-ivory" />
        </span>
      </div>
      <style>{`@keyframes scrollLine{0%{transform:translateY(-100%)}100%{transform:translateY(200%)}}`}</style>
    </section>
  );
}
