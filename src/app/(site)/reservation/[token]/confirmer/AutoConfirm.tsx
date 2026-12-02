"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { confirmVenue } from "../actions";
import { useLang } from "@/lib/useLang";

export default function AutoConfirm({ token, already, children }: { token: string; already: boolean; children: ReactNode }) {
  const [done, setDone] = useState(already);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { t } = useLang();

  useEffect(() => {
    if (already) return;
    confirmVenue(token).then(() => setDone(true), () => setFailed(true));
  }, [token, already]);

  useEffect(() => {
    if (!done || !box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(box.current.children, { opacity: 0, y: 30, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", stagger: 0.12, duration: 1, ease: "expo.out" });
  }, [done]);

  if (failed) {
    return (
      <div>
        <h1 className="font-display text-4xl">{t("Oups, ça n'a pas marché", "Oops, that didn't work")}</h1>
        <button onClick={() => location.reload()} className="btn btn-primary mt-6">{t("Réessayer", "Try again")}</button>
      </div>
    );
  }
  if (!done) return <p className="py-20 text-soft">{t("Je confirme ta venue…", "Confirming your visit…")}</p>;
  return <div ref={box}>{children}</div>;
}
