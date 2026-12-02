"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

const FROM: Record<string, gsap.TweenVars> = {
  up: { y: 60, opacity: 0 },
  fade: { opacity: 0 },
  scale: { scale: 0.9, opacity: 0 },
  blur: { opacity: 0, filter: "blur(16px)", y: 24 },
  left: { x: -60, opacity: 0 },
  right: { x: 60, opacity: 0 },
};

/** Scroll fluide (Lenis) + animations au scroll pour tout élément [data-reveal] / [data-parallax]. */
export default function MotionRoot() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  // Clic sur un lien vers la page où l'on est déjà (logo, menu, pied de page) : on remonte en haut en douceur.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a");
      if (!a || a.target === "_blank" || !a.href) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.hash || url.pathname !== location.pathname || url.search !== location.search) return;
      const lenis = (window as unknown as { __lenis?: Lenis }).__lenis;
      if (lenis) lenis.scrollTo(0, { duration: 1.2 });
      else window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    // Phase de capture : avant que le lien de Next.js ne prenne le clic en charge
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    (window as unknown as { __lenis?: Lenis }).__lenis?.scrollTo(0, { immediate: true });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    /** Anime l'apparition d'un bloc [data-reveal] (une seule fois). */
    const reveal = (el: HTMLElement) => {
      if (el.dataset.revealed) return;
      el.dataset.revealed = "1";
      if (reduce) return void gsap.set(el, { opacity: 1 });
      gsap.fromTo(el, FROM[el.dataset.reveal || "up"] ?? FROM.up, {
        x: 0, y: 0, scale: 1, opacity: 1, filter: "blur(0px)",
        duration: 1.3,
        ease: "expo.out",
        delay: Number(el.dataset.delay ?? 0),
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
      });
    };

    const ctx = gsap.context(() => {
      document.querySelectorAll<HTMLElement>("[data-reveal]").forEach(reveal);
      if (reduce) return;
      document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
        gsap.fromTo(el, { yPercent: -Number(el.dataset.parallax) }, {
          yPercent: Number(el.dataset.parallax),
          ease: "none",
          scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true },
        });
      });
    });

    // Blocs ajoutés sans changer d'adresse (ex. « Mon espace » juste après la connexion) : animés eux aussi,
    // sinon ils resteraient invisibles jusqu'à un rechargement.
    let refresh: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver((mutations) => {
      const found: HTMLElement[] = [];
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.matches("[data-reveal]")) found.push(n);
          n.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => found.push(el));
        });
      }
      const fresh = found.filter((el) => !el.dataset.revealed);
      if (!fresh.length) return;
      ctx.add(() => fresh.forEach(reveal));
      clearTimeout(refresh);
      refresh = setTimeout(() => ScrollTrigger.refresh(), 100);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const t = setTimeout(() => ScrollTrigger.refresh(), 300);
    return () => {
      clearTimeout(t);
      clearTimeout(refresh);
      observer.disconnect();
      ctx.revert();
      document.querySelectorAll<HTMLElement>("[data-revealed]").forEach((el) => delete el.dataset.revealed);
    };
  }, [pathname]);

  return null;
}
