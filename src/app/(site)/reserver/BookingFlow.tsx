"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import gsap from "gsap";
import { createBooking } from "./actions";
import PasswordInput from "@/components/PasswordInput";
import { depositFor, fmtSlot as fmtSlotL, isNightSlot, promoValue, rewardValue, toMin } from "@/lib/booking-rules";
import { useLang } from "@/lib/useLang";
import { LOCALE } from "@/lib/i18n";
import { euros } from "@/lib/money";
import type { GalleryMedia } from "@/lib/gallery";
import ServicePhotos from "@/components/site/ServicePhotos";
import { shrinkImage } from "@/lib/image-client";

type Option = { id: string; name: string; priceCents: number; extraMinutes: number };
type Service = { id: string; name: string; description: string; priceCents: number; priceFrom?: boolean; compareAtCents?: number | null; durationMin: number; imageUrl: string | null; options: Option[] };
type Category = { id: string; name: string; universe?: string; services: Service[] };
type Reward = { label: string; amountCents: number; percent: number; capCents: number; validFrom: string; validUntil: string };
type PromoRule = { type: string; percent: number; amountCents: number; capCents: number; minTotalCents: number };
type ClientInfo = { firstName: string; lastName: string; email: string; phone: string; instagram: string; marketingOptIn: boolean };


export default function BookingFlow(props: {
  categories: Category[];
  settings: { allowDeposit: boolean; allowFull: boolean; depositType: "percent" | "fixed"; depositPercent: number; depositCents: number; welcomeText: string; welcomeGift?: { amountCents: number; percent: number; capCents: number } | null; address?: string };
  client: ClientInfo | null;
  rewards: Reward[];
  initialServiceId?: string;
  initialDate?: string;
  media?: Record<string, GalleryMedia[]>;
}) {
  const { categories, settings, client, rewards } = props;
  const router = useRouter();
  const { lang, t, l: lnk } = useLang();
  const loc = LOCALE[lang];
  const eur = (c: number) => euros(c, lang);
  const fmtSlot = (x: string) => fmtSlotL(x, lang);
  const STEPS = t(["Prestation", "Créneau", "Tes infos", "Paiement"], ["Service", "Time", "Your details", "Payment"]);
  const dayLabel = (d0: string) => {
    const d = new Date(`${d0}T12:00:00Z`);
    return {
      wd: d.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" }).replace(".", ""),
      day: d.getUTCDate(),
      month: d.toLocaleDateString(loc, { month: "short", timeZone: "UTC" }).replace(".", ""),
      long: d.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
    };
  };
  const allServices = useMemo(() => categories.flatMap((c) => c.services), [categories]);
  const initial = allServices.find((s) => s.id === props.initialServiceId);

  const [step, setStep] = useState(0);
  const [catId, setCatId] = useState(initial ? categories.find((c) => c.services.includes(initial))!.id : categories[0]?.id);
  // Univers (Ongles, Mains & pieds, Cils, Épilation…) : regroupe les catégories d'une grande carte
  const universes = [...new Set(categories.map((c) => c.universe || ""))];
  const universe = categories.find((c) => c.id === catId)?.universe || "";
  const inUniverse = categories.filter((c) => (c.universe || "") === universe);
  const [serviceId, setServiceId] = useState(initial?.id ?? "");
  const [optionIds, setOptionIds] = useState<string[]>([]);
  const [availRaw, setAvail] = useState<{ key: string; days: Record<string, string[]>; extra: Record<string, { from: number; cents: number }>; from: string; to: string } | null>(null);
  const [viewMonth, setViewMonth] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [info, setInfo] = useState({
    firstName: client?.firstName ?? "", lastName: client?.lastName ?? "", email: client?.email ?? "",
    phone: client?.phone ?? "", instagram: client?.instagram ?? "", note: "",
  });
  const [inspi, setInspi] = useState<{ url: string; uploading: boolean; error: string }>({ url: "", uploading: false, error: "" });
  const [paymentMode, setPaymentMode] = useState<"DEPOSIT" | "FULL">(settings.allowDeposit ? "DEPOSIT" : "FULL");
  const [acceptRules, setAcceptRules] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [createAccount, setCreateAccount] = useState(false);
  const [password, setPassword] = useState("");
  // Codes saisis par la cliente dans le récapitulatif (jamais appliqués automatiquement) :
  // un code promo (réduction tout de suite) et/ou un code de parrainage (cadeau après la 1re pose).
  const [codeOpen, setCodeOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; text: string; rule: PromoRule } | null>(null);
  const [referral, setReferral] = useState<{ code: string; sponsor: string; gift: string } | null>(null);
  const [promoMsg, setPromoMsg] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const panel = useRef<HTMLDivElement>(null);

  const service = allServices.find((s) => s.id === serviceId);
  const options = service?.options.filter((o) => optionIds.includes(o.id)) ?? [];
  const subtotal = (service?.priceCents ?? 0) + options.reduce((s, o) => s + o.priceCents, 0);
  const duration = (service?.durationMin ?? 0) + options.reduce((s, o) => s + o.extraMinutes, 0);

  // Même règle que le serveur : la meilleure récompense valide à la date du RDV
  const reward = useMemo(() => {
    if (!date) return null;
    // Comparé par jour (heure de Paris) : un cadeau reçu aujourd'hui vaut pour un RDV aujourd'hui
    const parisDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
    let best: { label: string; cents: number } | null = null;
    for (const r of rewards) {
      if (parisDay(r.validFrom) > date || parisDay(r.validUntil) < date) continue;
      const cents = rewardValue(subtotal, r);
      if (cents > 0 && (!best || cents > best.cents)) best = { label: r.label, cents };
    }
    // Espace créé avec cette réservation : le cadeau de bienvenue s'applique dès ce rendez-vous
    if (!client && createAccount && settings.welcomeGift) {
      const cents = rewardValue(subtotal, settings.welcomeGift);
      if (cents > 0 && (!best || cents > best.cents)) best = { label: t("Cadeau de bienvenue", "Welcome gift"), cents };
    }
    return best;
  }, [rewards, date, subtotal, client, createAccount, settings.welcomeGift, t]);
  // Majoration soirée (selon le jour et l'heure choisis)
  const extraDay = date ? availRaw?.extra?.[date] : undefined;
  const surcharge = extraDay && time && toMin(time) >= extraDay.from ? extraDay.cents : 0;
  // Une seule réduction par rendez-vous : la plus avantageuse (même règle que le serveur)
  const promoCents = promo && subtotal >= promo.rule.minTotalCents ? promoValue(subtotal, promo.rule) : 0;
  const promoWins = promoCents > 0 && promoCents > (reward?.cents ?? 0);
  const discount = promoWins
    ? { label: `${t("Code", "Code")} ${promo!.code}`, cents: promoCents }
    : reward;
  const total = subtotal + surcharge - (discount?.cents ?? 0);
  const deposit = depositFor(total, settings);
  const due = paymentMode === "FULL" ? total : deposit;

  // Animation entre les étapes
  useEffect(() => {
    if (!panel.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(panel.current, { opacity: 0, y: 24, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "expo.out" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  // Créneaux disponibles (rechargés à chaque arrivée sur l'étape 2 ou changement de prestation/options)
  const slotKey = `${serviceId}|${optionIds.join(",")}|${step}`;
  const avail = availRaw?.key === slotKey ? availRaw : null;
  const loadingSlots = step === 1 && !avail;
  useEffect(() => {
    if (step !== 1 || !serviceId) return;
    let alive = true;
    fetch(`/api/disponibilites?service=${serviceId}&options=${optionIds.join(",")}`)
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        setAvail({ ...data, key: slotKey });
        const days = Object.keys(data.days ?? {});
        const first = props.initialDate && data.days[props.initialDate] ? props.initialDate : days[0] ?? "";
        setDate((cur) => (cur && data.days[cur] ? cur : first));
        setViewMonth((cur) => cur || (first || data.from).slice(0, 7));
      });
    return () => {
      alive = false;
    };
  }, [step, serviceId, optionIds, props.initialDate, slotKey]);

  async function upload(file: File) {
    setInspi({ url: "", uploading: true, error: "" });
    const fd = new FormData();
    fd.append("file", await shrinkImage(file)); // photo de téléphone allégée avant l'envoi
    const res = await fetch("/api/upload/inspiration", { method: "POST", body: fd });
    const data = await res.json();
    setInspi(res.ok ? { url: data.url, uploading: false, error: "" } : { url: "", uploading: false, error: data.error });
  }

  const canNext = [
    !!service,
    !!date && !!time && !!avail?.days[date]?.includes(time),
    info.firstName.trim() && /\S+@\S+\.\S+/.test(info.email) && info.phone.trim().length >= 6 && !inspi.uploading,
    acceptRules && (!createAccount || password.length >= 8),
  ][step];

  async function applyCode(code = promoInput) {
    if (!code.trim()) return;
    setPromoBusy(true);
    setPromoMsg("");
    try {
      const res = await fetch("/api/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, serviceId, optionIds, email: info.email, phone: info.phone, lang }),
      });
      const data = await res.json();
      if (data.ok && data.kind === "referral") {
        setReferral({ code: data.code, sponsor: data.sponsor, gift: data.gift });
        setPromoInput("");
        setCodeOpen(false);
      } else if (data.ok) {
        setPromo({ code: data.code, text: data.text, rule: data.rule });
        setPromoInput("");
        setCodeOpen(false);
      } else {
        setPromoMsg(data.error);
      }
    } catch {
      setPromoMsg(t("Vérification impossible, réessaie.", "Couldn't check the code, please try again."));
    }
    setPromoBusy(false);
  }

  function goNext() {
    setStep(step + 1);
  }

  /** Bloc « code promo ou parrainage » (dans le récapitulatif, à l'étape du paiement). */
  function codeBox() {
    const canAdd = !promo || !referral;
    return (
      <div className="space-y-2">
        {referral && (
          <div className="flex items-start justify-between gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
            <span>
              🍒 {t("Parrainée par", "Referred by")} <strong className="font-medium">{referral.sponsor}</strong>
              <span className="block text-xs text-soft">
                {t(`${referral.gift} pour toi après ton 1er rendez-vous (et pour ${referral.sponsor}).`, `${referral.gift} for you after your first appointment (and for ${referral.sponsor}).`)}
                {!client && !createAccount && t(" Crée ton espace pour en profiter, maintenant ou plus tard.", " Create your account to enjoy it, now or later.")}
              </span>
            </span>
            <button type="button" className="shrink-0 text-xs underline" onClick={() => setReferral(null)}>{t("Retirer", "Remove")}</button>
          </div>
        )}
        {promo && (
          <div className="flex items-start justify-between gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
            <span>
              🎟️ <strong className="font-medium tracking-wider">{promo.code}</strong> · {promo.text}
              {!promoWins && (
                <span className="block text-xs text-soft">
                  {promoCents === 0
                    ? t("Pas valable pour cette prestation.", "Not valid for this service.")
                    : t("Ton cadeau est plus avantageux : c'est lui qui est appliqué.", "Your gift is a better deal, so it's the one applied.")}
                </span>
              )}
            </span>
            <button type="button" className="shrink-0 text-xs underline" onClick={() => setPromo(null)}>{t("Retirer", "Remove")}</button>
          </div>
        )}
        {canAdd && !codeOpen && (
          <button type="button" onClick={() => setCodeOpen(true)} className="text-sm text-bordeaux underline underline-offset-4">
            + {promo ? t("Ajouter un code de parrainage", "Add a referral code") : referral ? t("Ajouter un code promo", "Add a promo code") : t("Ajouter un code promo ou de parrainage", "Add a promo or referral code")}
          </button>
        )}
        {canAdd && codeOpen && (
          <div>
            <div className="flex gap-2">
              <input
                className="field flex-1 !py-2 uppercase tracking-wider"
                value={promoInput}
                onChange={(e) => { setPromoInput(e.target.value); setPromoMsg(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyCode(); } }}
                placeholder={t("Ton code", "Your code")}
                autoComplete="off"
                autoFocus
                aria-label={t("Code promo ou de parrainage", "Promo or referral code")}
              />
              <button type="button" className="btn btn-primary btn-sm shrink-0" disabled={!promoInput.trim() || promoBusy} onClick={() => applyCode()}>
                {promoBusy ? "…" : t("Appliquer", "Apply")}
              </button>
            </div>
            {promoMsg && <p className="mt-2 text-xs text-cherry">{promoMsg}</p>}
            <button type="button" className="mt-2 text-xs text-soft underline" onClick={() => { setCodeOpen(false); setPromoInput(""); setPromoMsg(""); }}>
              {t("Annuler", "Cancel")}
            </button>
          </div>
        )}
        {reward && !promo && <p className="text-xs text-soft">{t("Un seul avantage par rendez-vous : le plus intéressant pour toi est appliqué.", "One discount per appointment: the best one for you is applied.")}</p>}
      </div>
    );
  }

  function submit() {
    setError("");
    startTransition(async () => {
      const res = await createBooking({
        serviceId, optionIds, date, time, ...info,
        inspirationUrl: inspi.url, paymentMode, acceptRules: acceptRules as true,
        marketing, createAccount: !client && createAccount, password, referralCode: referral?.code ?? "",
        promoCode: promo?.code ?? "",
      });
      if (!res.ok) {
        setError(res.error);
        if (res.slot) setStep(1);
        return;
      }
      // Page de paiement Stripe (hors du site) ou page « réservation reçue »
      if (/^https?:/.test(res.payUrl)) window.location.assign(res.payUrl);
      else router.push(res.payUrl);
    });
  }

  // Calendrier du mois affiché (lundi en premier)
  const monthCells = useMemo(() => {
    if (!viewMonth) return [];
    const [y, m] = viewMonth.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const lead = (first.getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d++) cells.push(`${viewMonth}-${String(d).padStart(2, "0")}`);
    return cells;
  }, [viewMonth]);
  const shiftMonth = (delta: number) => {
    const [y, m] = viewMonth.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1 + delta, 1));
    setViewMonth(next.toISOString().slice(0, 7));
  };
  const monthTitle = viewMonth
    ? new Date(`${viewMonth}-01T12:00:00Z`).toLocaleDateString(loc, { month: "long", year: "numeric", timeZone: "UTC" })
    : "";

  return (
    <div className="mx-auto grid max-w-7xl gap-12 px-4 pb-28 sm:px-8 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_420px] lg:pb-0 xl:gap-20">
      <div className="min-w-0">
        <div className="eyebrow text-cherry">{t("Réservation", "Booking")}</div>
        <h1 className="mt-3 font-display text-5xl sm:text-6xl">
          {t("Ton moment", "Your beauty")} <span className="font-signature text-bordeaux">{t("beauté", "moment")}</span>
        </h1>

        {/* Progression */}
        <ol className="mt-10 flex gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <button
                type="button"
                disabled={i > step}
                onClick={() => setStep(i)}
                className="w-full text-left disabled:cursor-default"
              >
                <div className="h-[3px] overflow-hidden rounded-full bg-line">
                  <div className={`h-full bg-bordeaux transition-all duration-700 ${i <= step ? "w-full" : "w-0"}`} />
                </div>
                <div className={`mt-2 text-[0.7rem] uppercase tracking-[0.16em] ${i === step ? "text-bordeaux" : "text-soft"}`}>
                  <span className="hidden sm:inline">{i + 1}. </span>{s}
                </div>
              </button>
            </li>
          ))}
        </ol>

        <div ref={panel} className="mt-10">
          {step === 0 && (
            <div>
              {universes.length > 1 && (
                <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:gap-3">
                  {universes.map((u) => (
                    <button
                      key={u || "autres"}
                      type="button"
                      onClick={() => setCatId(categories.find((c) => (c.universe || "") === u)!.id)}
                      className={`rounded-2xl border px-5 py-3 text-left font-display text-xl transition-colors sm:flex-1 sm:text-center ${universe === u ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-ivory hover:border-bordeaux"}`}
                    >
                      {u || t("Autres", "Other")}
                    </button>
                  ))}
                </div>
              )}
              <div className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 ${inUniverse.length < 2 ? "hidden" : ""}`}>
                {inUniverse.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCatId(c.id)}
                    className={`shrink-0 rounded-full border px-5 py-2 text-sm transition-colors ${catId === c.id ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-ivory hover:border-bordeaux"}`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <div className="mt-6 grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))]">
                {categories.find((c) => c.id === catId)?.services.map((s) => {
                  const active = s.id === serviceId;
                  return (
                    <div
                      key={s.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={active}
                      onClick={() => { setServiceId(s.id); setOptionIds([]); setTime(""); }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setServiceId(s.id); setOptionIds([]); setTime(""); } }}
                      className={`group relative flex cursor-pointer gap-4 overflow-hidden rounded-3xl border p-4 text-left transition-all duration-300 sm:p-5 ${active ? "border-bordeaux bg-ivory shadow-[0_18px_40px_-24px_rgba(123,15,31,.6)]" : "border-line bg-ivory/60 hover:-translate-y-0.5 hover:border-bordeaux/50"}`}
                    >
                      <ServicePhotos cover={s.imageUrl} items={props.media?.[s.id] ?? []} name={s.name} className="h-24 w-20" />
                      <div className="min-w-0 flex-1">
                        <div className="pr-3 font-display text-2xl leading-tight">{s.name}</div>
                        <div className="mt-1.5 flex items-baseline justify-between gap-3">
                          <span className="text-xs uppercase tracking-[0.14em] text-soft">{s.durationMin} min</span>
                          <span className="whitespace-nowrap font-display text-2xl text-bordeaux">{s.compareAtCents ? <span className="mr-2 text-base text-soft line-through">{eur(s.compareAtCents)}</span> : null}{s.priceFrom && <span className="mr-1 text-sm text-soft">{t("dès", "from")}</span>}{eur(s.priceCents)}</span>
                        </div>
                        {s.description && <p className="mt-2 text-sm text-soft">{s.description}</p>}
                      </div>
                      <span className={`absolute right-3 top-3 h-2.5 w-2.5 rounded-full transition-all ${active ? "scale-100 bg-cherry" : "scale-0"}`} />
                    </div>
                  );
                })}
              </div>

              {service && service.options.length > 0 && (
                <div className="mt-8">
                  <div className="label">{t("Options", "Extras")}</div>
                  <div className="flex flex-wrap gap-3">
                    {service.options.map((o) => {
                      const on = optionIds.includes(o.id);
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => { setOptionIds((ids) => (on ? ids.filter((i) => i !== o.id) : [...ids, o.id])); setTime(""); }}
                          className={`rounded-full border px-5 py-2.5 text-sm transition-all ${on ? "border-bordeaux bg-blush text-bordeaux" : "border-line bg-ivory hover:border-bordeaux"}`}
                        >
                          {on ? "✓ " : "+ "}{o.name} <span className="text-bordeaux">+{eur(o.priceCents)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div>
              {loadingSlots && !avail ? (
                <div className="py-16 text-center text-soft">{t("On regarde l'agenda…", "Checking the calendar…")}</div>
              ) : avail && Object.keys(avail.days).length === 0 ? (
                <div className="card p-10 text-center">
                  <div className="font-display text-3xl">{t("Tout est complet pour le moment", "Fully booked for now")}</div>
                  <p className="mt-3 text-soft">{t("Reviens très vite, de nouveaux créneaux se libèrent régulièrement 🤍", "Come back soon, new slots open up regularly 🤍")}</p>
                </div>
              ) : (
                <div className="grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                  {/* Calendrier */}
                  <div className="rounded-[2rem] border border-line bg-ivory p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                      <button type="button" onClick={() => shiftMonth(-1)} disabled={!avail || viewMonth <= avail.from.slice(0, 7)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line transition-colors hover:border-bordeaux disabled:opacity-30" aria-label={t("Mois précédent", "Previous month")}>←</button>
                      <div className="font-display text-2xl first-letter:uppercase">{monthTitle}</div>
                      <button type="button" onClick={() => shiftMonth(1)} disabled={!avail || viewMonth >= avail.to.slice(0, 7)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line transition-colors hover:border-bordeaux disabled:opacity-30" aria-label={t("Mois suivant", "Next month")}>→</button>
                    </div>
                    <div className="mt-5 grid grid-cols-7 gap-1 text-center text-[0.68rem] uppercase tracking-[0.12em] text-soft">
                      {t(["L", "M", "M", "J", "V", "S", "D"], ["M", "T", "W", "T", "F", "S", "S"]).map((d, i) => <div key={i} className="pb-2">{d}</div>)}
                      {monthCells.map((d, i) => {
                        if (!d) return <div key={`x${i}`} />;
                        const has = !!avail?.days[d];
                        const on = d === date;
                        return (
                          <button
                            key={d}
                            type="button"
                            disabled={!has}
                            onClick={() => { setDate(d); setTime(""); }}
                            className={`relative mx-auto flex aspect-square w-full max-w-12 items-center justify-center rounded-full font-display text-lg transition-all ${
                              on ? "bg-bordeaux text-ivory shadow-[0_10px_24px_-12px_rgba(123,15,31,.8)]" : has ? "text-ink hover:bg-blush" : "text-soft/35"
                            }`}
                          >
                            {Number(d.slice(8))}
                            {has && !on && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-cherry" />}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-4 flex items-center gap-2 text-xs text-soft"><span className="h-1.5 w-1.5 rounded-full bg-cherry" /> {t("Jour avec des créneaux libres", "Day with free slots")}</p>
                  </div>

                  {/* Créneaux du jour */}
                  <div>
                    {date ? (
                      <>
                        <div className="font-display text-2xl first-letter:uppercase">{dayLabel(date).long}</div>
                        {(() => {
                          const slots = avail?.days[date] ?? [];
                          const ex = avail?.extra?.[date];
                          const normal = ex ? slots.filter((s) => toMin(s) < ex.from) : slots;
                          const evening = ex ? slots.filter((s) => toMin(s) >= ex.from) : [];
                          const chip = (s: string, extra?: number) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setTime(s)}
                              className={`flex flex-col items-center rounded-2xl border py-3 transition-all ${s === time ? "border-bordeaux bg-blush text-bordeaux" : "border-line bg-ivory hover:border-bordeaux"}`}
                            >
                              <span className="font-display text-xl leading-none">{fmtSlot(s)}</span>
                              {(extra || isNightSlot(s)) && (
                                <span className="mt-1 text-[0.65rem] uppercase tracking-wider text-cherry">
                                  {isNightSlot(s) ? t("nuit · ", "night · ") : ""}{extra ? `+${eur(extra)}` : ""}
                                </span>
                              )}
                            </button>
                          );
                          return (
                            <div className="mt-4 space-y-5">
                              {normal.length > 0 && (
                                <div>
                                  {evening.length > 0 && <div className="label">{t("Journée", "Daytime")}</div>}
                                  <div className="grid grid-cols-3 gap-2">{normal.map((s) => chip(s))}</div>
                                </div>
                              )}
                              {evening.length > 0 && ex && (
                                <div>
                                  <div className="label">{t("Soirée", "Evening")} · +{eur(ex.cents)}</div>
                                  <div className="grid grid-cols-3 gap-2">{evening.map((s) => chip(s, ex.cents))}</div>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </>
                    ) : (
                      <p className="text-soft">{t("Choisis un jour dans le calendrier.", "Pick a day in the calendar.")}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-5 sm:grid-cols-2">
              {client && (
                <div className="sm:col-span-2 rounded-2xl bg-blush px-5 py-4 text-sm text-bordeaux">
                  {t("Connectée en tant que", "Signed in as")} {client.email} 🤍
                </div>
              )}
              <Field label={t("Prénom *", "First name *")} value={info.firstName} onChange={(v) => setInfo({ ...info, firstName: v })} autoComplete="given-name" />
              <Field label={t("Nom", "Last name")} value={info.lastName} onChange={(v) => setInfo({ ...info, lastName: v })} autoComplete="family-name" />
              <Field label="E-mail *" type="email" value={info.email} onChange={(v) => setInfo({ ...info, email: v })} autoComplete="email" disabled={!!client} />
              <Field label={t("Téléphone *", "Phone *")} type="tel" value={info.phone} onChange={(v) => setInfo({ ...info, phone: v })} autoComplete="tel" />
              <Field label={t("Instagram (pour te taguer)", "Instagram (so we can tag you)")} value={info.instagram} onChange={(v) => setInfo({ ...info, instagram: v })} placeholder="@" />
              <div>
                <span className="label">{t("Ton inspi (photo)", "Your inspo (photo)")}</span>
                <label className="field flex cursor-pointer items-center gap-3 text-sm text-soft">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                  {inspi.uploading ? t("Envoi…", "Uploading…") : inspi.url ? t("✓ Photo ajoutée — changer", "✓ Photo added — change") : t("Ajouter une photo", "Add a photo")}
                </label>
                {inspi.error && <p className="mt-1 text-xs text-cherry">{inspi.error}</p>}
              </div>
              {inspi.url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={inspi.url} alt={t("Ton inspiration", "Your inspiration")} className="h-40 w-32 rounded-2xl object-cover sm:col-span-2" />
              )}
              <div className="sm:col-span-2">
                <span className="label">{t("Un mot pour nous", "A note for us")}</span>
                <textarea className="field min-h-28" value={info.note} onChange={(e) => setInfo({ ...info, note: e.target.value })} placeholder={t("Forme, longueur, couleur, allergies…", "Shape, length, colour, allergies…")} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8">
              <div className="lg:hidden">
                <div className="label">{t("Code promo ou parrainage", "Promo or referral code")}</div>
                {codeBox()}
              </div>

              <div>
                <div className="label">{t("Je règle", "I'll pay")}</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {settings.allowDeposit && (
                    <PayCard on={paymentMode === "DEPOSIT"} onClick={() => setPaymentMode("DEPOSIT")} title={`${t("L'acompte", "The deposit")}${settings.depositType === "percent" ? ` (${settings.depositPercent}${t(" %", "%")})` : ""} · ${eur(deposit)}`} text={t(`Le reste (${eur(total - deposit)}) sur place, le jour J.`, `The rest (${eur(total - deposit)}) at the salon, on the day.`)} />
                  )}
                  {settings.allowFull && (
                    <PayCard on={paymentMode === "FULL"} onClick={() => setPaymentMode("FULL")} title={`${t("La totalité", "The full amount")} · ${eur(total)}`} text={t("Tout est réglé, tu n'as plus qu'à venir.", "All paid, you just have to show up.")} />
                  )}
                </div>
              </div>

              {!client && (
                <div>
                  <div className="label">{t("Mon espace Élite", "My Élite account")}</div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <PayCard on={!createAccount} onClick={() => setCreateAccount(false)} title={t("Continuer sans compte", "Continue without an account")} text={t("Tu reçois tout par e-mail.", "You'll get everything by e-mail.")} />
                    <PayCard
                      on={createAccount}
                      onClick={() => setCreateAccount(true)}
                      title={t("Créer mon espace", "Create my account")}
                      text={t(
                        `${settings.welcomeText ? `${settings.welcomeText} dès ce rendez-vous, ` : ""}carte fidélité, cadeau d'anniversaire.`,
                        `${settings.welcomeText ? `${settings.welcomeText} on this appointment, ` : ""}loyalty card, birthday gift.`,
                      )}
                    />
                  </div>
                  {createAccount && (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <Field label={t("Mot de passe (8 caractères min.) *", "Password (min. 8 characters) *")} type="password" value={password} onChange={setPassword} autoComplete="new-password" />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <Check checked={acceptRules} onChange={setAcceptRules}>
                  {t("J'accepte les ", "I accept the ")}
                  <Link href={lnk("/regles")} target="_blank" className="underline underline-offset-4">{t("règles du salon", "salon policies")}</Link>
                  {t(" et les ", " and the ")}
                  <Link href={lnk("/cgv")} target="_blank" className="underline underline-offset-4">{t("conditions de vente", "terms of sale")}</Link>
                  {t(" (acompte, report, retards). *", " (deposit, rescheduling, lateness). *")}
                </Check>
                {!client?.marketingOptIn && (
                  <Check checked={marketing} onChange={setMarketing}>
                    {t(
                      "J'accepte de recevoir les dispos, promos et petites attentions de Élite Beauté Paris par e-mail. Désinscription en un clic.",
                      "I'd like to receive new slots, offers and little treats from Élite Beauté Paris by e-mail. Unsubscribe in one click.",
                    )}
                  </Check>
                )}
              </div>

              <div className="rounded-2xl border border-dashed border-gold/60 bg-ivory px-5 py-4 text-sm text-soft">
                {t("Paiement sécurisé. ", "Secure payment. ")}
                <strong className="font-medium text-ink">{t("Mode test", "Test mode")}</strong>
                {t(" : aucun vrai paiement n'est encore encaissé.", ": no real payment is taken yet.")}
              </div>
            </div>
          )}

          {error && <p className="mt-6 rounded-2xl bg-blush px-5 py-4 text-sm text-bordeaux">{error}</p>}

          <div className="mt-10 flex items-center justify-between gap-4">
            {step > 0 ? (
              <button type="button" onClick={() => setStep(step - 1)} className="text-sm uppercase tracking-[0.14em] text-soft hover:text-bordeaux">
                ← {t("Retour", "Back")}
              </button>
            ) : <span />}
            {step < 3 ? (
              <button type="button" disabled={!canNext} onClick={goNext} className="btn btn-primary px-8">
                {t("Continuer", "Continue")} →
              </button>
            ) : (
              <button type="button" disabled={!canNext || pending} onClick={submit} className="btn btn-primary px-8">
                {pending ? t("Un instant…", "One moment…") : due > 0 ? `${t("Payer", "Pay")} ${eur(due)} →` : t("Confirmer ma réservation →", "Confirm my booking →")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Récap (ordinateur) */}
      <aside className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
        {Summary({})}
      </aside>

      {/* Récap (mobile) : barre fixe en bas */}
      {service && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="truncate font-display text-lg leading-tight">{service.name}</div>
                <div className="text-xs text-soft first-letter:uppercase">
                  {date && time ? `${dayLabel(date).long} · ${fmtSlot(time)}` : t("Créneau à choisir", "Pick a time")}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-display text-3xl text-bordeaux">{eur(total)}</span>
                <span className="text-soft transition-transform group-open:rotate-180">⌃</span>
              </div>
            </summary>
            <div className="mt-4 max-h-[60vh] overflow-y-auto pb-2">{Summary({ compact: true })}</div>
          </details>
        </div>
      )}
    </div>
  );

  function Summary({ compact = false }: { compact?: boolean }) {
    const cat = categories.find((c) => c.services.some((x) => x.id === serviceId));
    const end = time ? (() => {
      const m = toMin(time) + duration;
      return fmtSlot(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`);
    })() : "";
    const l = date ? dayLabel(date) : null;
    const payNow = settings.allowDeposit && paymentMode === "DEPOSIT" ? deposit : total;
    return (
      <div className={`overflow-hidden rounded-[2rem] border border-line bg-ivory ${compact ? "" : "shadow-[0_30px_60px_-40px_rgba(123,15,31,.45)]"}`}>
        {!compact && (
          <div className="relative overflow-hidden bg-bordeaux px-8 pb-8 pt-7 text-ivory">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-cherry/40 blur-2xl" />
            <div className="relative">
              <div className="eyebrow text-blush">{t("Ton rendez-vous", "Your appointment")}</div>
              <div className="mt-3 font-display text-[2.1rem] leading-[1.05]">{service?.name ?? t("Choisis ta prestation", "Choose your service")}</div>
              {service && (
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {cat && <span className="rounded-full bg-ivory/15 px-3 py-1">{cat.name}</span>}
                  <span className="rounded-full bg-ivory/15 px-3 py-1">{Math.floor(duration / 60) ? `${Math.floor(duration / 60)}h${String(duration % 60).padStart(2, "0")}` : `${duration} min`}</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className={compact ? "space-y-5 p-5" : "space-y-6 p-8"}>
          {/* Date */}
          {l && time ? (
            <div className="flex items-center gap-5">
              <div className="flex w-[74px] shrink-0 flex-col items-center rounded-2xl bg-cream py-2.5">
                <span className="text-[0.65rem] uppercase tracking-[0.16em] text-soft">{l.wd}</span>
                <span className="font-display text-4xl leading-none text-bordeaux">{l.day}</span>
                <span className="text-[0.65rem] uppercase tracking-[0.12em] text-soft">{l.month}</span>
              </div>
              <div>
                <div className="font-display text-3xl leading-none">{fmtSlot(time)}</div>
                <div className="mt-1.5 text-sm text-soft">{t("fin vers", "ends around")} {end}</div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line px-5 py-4 text-sm text-soft">
              {service ? t("Choisis ton créneau à l'étape 2", "Pick your time in step 2") : t("Commence par choisir ta prestation", "Start by choosing your service")}
            </div>
          )}

          {/* Détail */}
          {service && (
            <div className="space-y-3 border-t border-line pt-6 text-[0.95rem]">
              <Line k={service.name} v={eur(service.priceCents)} />
              {options.map((o) => <Line key={o.id} k={`+ ${o.name}`} v={eur(o.priceCents)} soft />)}
              {surcharge > 0 && <Line k={t("+ Majoration soirée", "+ Evening supplement")} v={eur(surcharge)} soft />}
              {discount && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-blush px-4 py-3 text-sm text-bordeaux">
                  <span>{promoWins ? "🎟️" : "🍒"} {discount.label}</span>
                  <span className="font-medium">-{eur(discount.cents)}</span>
                </div>
              )}
            </div>
          )}

          {/* Code promo ou parrainage : demandé au moment du paiement, comme sur les sites de réservation */}
          {service && step === 3 && !compact && <div className="border-t border-line pt-5">{codeBox()}</div>}

          {/* Total */}
          <div className="flex items-end justify-between border-t border-line pt-6">
            <span className="eyebrow text-soft">Total</span>
            <span className="font-display text-5xl leading-none text-bordeaux">{eur(total)}</span>
          </div>

          {service && (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-cream px-4 py-3">
                <div className="text-xs text-soft">{t("Aujourd'hui", "Today")}</div>
                <div className="mt-0.5 font-display text-2xl">{eur(payNow)}</div>
              </div>
              <div className="rounded-2xl bg-cream px-4 py-3">
                <div className="text-xs text-soft">{t("Sur place", "At the salon")}</div>
                <div className="mt-0.5 font-display text-2xl">{eur(total - payNow)}</div>
              </div>
            </div>
          )}

          {!compact && (
            <ul className="space-y-2 border-t border-line pt-6 text-sm text-soft">
              <li className="flex gap-3"><span className="text-cherry">✦</span>{t("Acompte déduit du prix final", "Deposit deducted from the final price")}</li>
              <li className="flex gap-3"><span className="text-cherry">✦</span>{t("Réservation reçue tout de suite par e-mail", "Booking receipt by e-mail right away")}</li>
              {settings.address && <li className="flex gap-3"><span className="text-cherry">✦</span>{settings.address}</li>}
            </ul>
          )}
        </div>
      </div>
    );
  }
}

function Line({ k, v, soft }: { k: string; v: string; soft?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${soft ? "text-soft" : ""}`}>
      <span>{k}</span>
      <span className="shrink-0 tabular-nums">{v}</span>
    </div>
  );
}

function Field(p: { label: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string; placeholder?: string; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="label">{p.label}</span>
      {p.type === "password" ? (
        <PasswordInput value={p.value} onChange={p.onChange} autoComplete={p.autoComplete} />
      ) : (
      <input className="field disabled:opacity-60" type={p.type ?? "text"} value={p.value} onChange={(e) => p.onChange(e.target.value)} autoComplete={p.autoComplete} placeholder={p.placeholder} disabled={p.disabled} />
      )}
    </label>
  );
}

function PayCard({ on, onClick, title, text }: { on: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-3xl border p-5 text-left transition-all ${on ? "border-bordeaux bg-ivory shadow-[0_18px_40px_-26px_rgba(123,15,31,.7)]" : "border-line bg-ivory/50 hover:border-bordeaux/50"}`}>
      <div className="flex items-center gap-3">
        <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${on ? "border-bordeaux" : "border-line"}`}>
          <span className={`h-2.5 w-2.5 rounded-full bg-bordeaux transition-transform ${on ? "scale-100" : "scale-0"}`} />
        </span>
        <span className="font-display text-xl">{title}</span>
      </div>
      <p className="mt-2 pl-8 text-sm text-soft">{text}</p>
    </button>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--bordeaux)]" />
      <span>{children}</span>
    </label>
  );
}
