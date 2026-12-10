"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/** Rideau d'ouverture (une fois par visite) : ÉLITE BEAUTÉ + signature qui s'écrit, puis le rideau se lève. */
export default function Intro() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (document.documentElement.dataset.intro !== "1" || !root.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      delete document.documentElement.dataset.intro;
      return;
    }
    const el = root.current;
    const tl = gsap.timeline({
      onComplete: () => {
        delete document.documentElement.dataset.intro;
        el.style.display = "none";
      },
    });
    tl.fromTo(el.querySelectorAll(".intro-letter"), { opacity: 0, y: 14 }, { opacity: 1, y: 0, stagger: 0.04, duration: 0.6, ease: "power3.out" })
      .fromTo(el.querySelector(".intro-sign"), { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 1.1, ease: "power2.inOut" }, "-=0.2")
      .to(el.querySelector(".intro-inner"), { opacity: 0, y: -20, duration: 0.5, ease: "power2.in" }, "+=0.25")
      .to(el, { yPercent: -100, duration: 1.1, ease: "expo.inOut" }, "-=0.15");
    return () => {
      tl.kill();
    };
  }, []);

  const word = "ÉLITE BEAUTÉ";
  return (
    <div
      ref={root}
      aria-hidden
      className="intro-curtain fixed inset-0 z-[100] hidden items-center justify-center bg-cream [html[data-intro='1']_&]:flex"
    >
      <div className="intro-inner text-center">
        <div className="font-display text-xl tracking-[0.55em] text-bordeaux sm:text-2xl">
          {word.split("").map((c, i) => (
            <span key={i} className="intro-letter inline-block opacity-0">
              {c === " " ? " " : c}
            </span>
          ))}
        </div>
        <div className="intro-sign font-signature mt-2 text-6xl text-bordeaux sm:text-7xl" style={{ clipPath: "inset(0 100% 0 0)" }}>
          Élite Beauté
        </div>
      </div>
    </div>
  );
}
