"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Cherry from "@/components/site/Cherry";
import { LoginForm, RegisterForm } from "./forms";
import { useLang } from "@/lib/useLang";

type Perk = { icon: string; title: string; text: string };

export default function AuthPanel(props: {
  perks: Perk[];
  visits: number;
  percent: number;
  welcome: string;
  email?: string;
  referral?: string;
  startOnRegister: boolean;
}) {
  const [tab, setTab] = useState<"login" | "register">(props.startOnRegister ? "register" : "login");
  const formBox = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const { t } = useLang();

  // #inscription dans l'URL -> onglet inscription
  useEffect(() => {
    if (location.hash === "#inscription") setTab("register"); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  // Entrée de page
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !left.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(".ap-in", { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.08, duration: 1, ease: "expo.out", delay: 0.1 });
      gsap.fromTo(".ap-stamp", { scale: 0 }, { scale: 1, stagger: 0.12, duration: 0.6, ease: "back.out(2)", delay: 0.6 });
    }, left.current);
    return () => ctx.revert();
  }, []);

  // Changement d'onglet
  useEffect(() => {
    if (!formBox.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(formBox.current, { opacity: 0, y: 16, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: "expo.out" });
  }, [tab]);

  // Sur ordinateur, tout tient dans l'écran : en défilant, on arrive directement au pied de page.
  return (
    <div className="grid lg:h-[100svh] lg:min-h-[660px] lg:grid-cols-2">
      {/* Univers XO : moitié gauche (ordinateur) */}
      <div ref={left} className="relative hidden overflow-hidden bg-[radial-gradient(ellipse_at_20%_10%,#b0162e_0%,#7b0f1f_45%,#3d0710_100%)] px-12 pb-8 pt-24 text-ivory lg:flex lg:items-center xl:px-20">
        <Cherry className="floaty pointer-events-none absolute -right-8 top-16 h-36 w-36 opacity-30" />
        <Cherry className="floaty pointer-events-none absolute -bottom-8 right-24 h-20 w-20 opacity-20 [animation-delay:-3s]" />
        <div className="relative mx-auto w-full max-w-xl">
          <div className="ap-in eyebrow text-blush">{t("Mon espace XO", "My XO account")}</div>
          <h1 className="ap-in mt-3 font-display text-5xl leading-[1.02] xl:text-6xl">
            {t("Chaque visite", "Every visit")} <span className="font-signature text-blush">{t("te gâte", "spoils you")}</span>
          </h1>

          {/* Carte fidélité */}
          <div className="ap-in mt-6 max-w-sm rounded-3xl border border-ivory/15 bg-ivory/10 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="font-signature text-2xl">Nailsbyxo</span>
              <span className="text-[0.6rem] uppercase tracking-[0.2em] text-blush">{t("Carte fidélité", "Loyalty card")}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {Array.from({ length: props.visits }, (_, i) => (
                <span key={i} className={`ap-stamp flex h-8 w-8 items-center justify-center rounded-full text-xs ${i < 3 ? "bg-blush text-bordeaux" : "border border-ivory/30 text-ivory/40"}`}>
                  {i < 3 ? "♥" : i + 1}
                </span>
              ))}
              <span className="ap-stamp rounded-full border border-dashed border-blush px-3 py-1 text-xs text-blush">-{props.percent}{t(" %", "%")}</span>
            </div>
          </div>

          <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4">
            {props.perks.map((p) => (
              <li key={p.title} className="ap-in flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ivory/10">{p.icon}</span>
                <div className="min-w-0">
                  <div className="font-display text-lg leading-tight">{p.title}</div>
                  <div className="text-xs leading-snug text-ivory/60 [@media(max-height:760px)]:hidden">{p.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Connexion / inscription : moitié droite */}
      <div className="flex items-center justify-center bg-cream px-4 pb-12 pt-24 sm:px-8 lg:pb-6 lg:pt-20 xl:px-16">
        <div className="w-full max-w-lg">
          <div className="card p-6 sm:p-8">
            <div className="relative grid grid-cols-2 rounded-full border border-line bg-cream p-1">
              <span
                className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-bordeaux transition-transform duration-500 ease-[cubic-bezier(.7,0,.2,1)]"
                style={{ transform: tab === "register" ? "translateX(100%)" : "none" }}
              />
              {(["login", "register"] as const).map((x) => (
                <button key={x} type="button" onClick={() => setTab(x)} className={`relative z-10 rounded-full py-2.5 text-sm transition-colors ${tab === x ? "text-ivory" : "text-ink"}`}>
                  {x === "login" ? t("Connexion", "Sign in") : t("Créer mon espace", "Create my account")}
                </button>
              ))}
            </div>

            <div ref={formBox} className="mt-6">
              {tab === "login" ? (
                <>
                  <h2 className="font-display text-3xl sm:text-4xl">
                    {t("Re", "Welcome ")}<span className="font-signature text-bordeaux">{t("bonjour", "back")}</span> 💋
                  </h2>
                  <p className="mb-5 mt-1 text-sm text-soft">{t("Retrouve tes rendez-vous, ta carte fidélité et tes cadeaux.", "Find your appointments, loyalty card and gifts.")}</p>
                  <LoginForm />
                </>
              ) : (
                <>
                  <h2 className="font-display text-3xl sm:text-4xl">
                    {t("Bienvenue", "Welcome")} <span className="font-signature text-bordeaux">{t("chez toi", "home")}</span>
                  </h2>
                  <p className="mb-5 mt-1 text-sm text-soft">
                    {props.welcome ? t(`${props.welcome} sur ta prochaine pose. `, `${props.welcome} your next set. `) : ""}
                    {t("Déjà réservé ? Utilise le même e-mail.", "Already booked? Use the same e-mail.")}
                  </p>
                  <RegisterForm email={props.email} welcome={props.welcome} referral={props.referral} />
                </>
              )}
            </div>
          </div>

          {/* Avantages en version courte (mobile / tablette) */}
          <div className="mt-5 flex flex-wrap justify-center gap-2 lg:hidden">
            {props.perks.slice(0, 4).map((p) => (
              <span key={p.title} className="rounded-full border border-line bg-ivory px-3 py-1.5 text-xs">
                {p.icon} {p.title}
              </span>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-soft">{t("Tes données restent privées. Tu choisis toi-même de recevoir ou non les promos.", "Your data stays private. You decide whether to receive offers.")}</p>
        </div>
      </div>
    </div>
  );
}
