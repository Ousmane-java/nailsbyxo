import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Confirm, Save } from "@/components/admin/ui";
import { statusBadge } from "@/components/admin/status";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { fmtDate, fmtDateTime, fmtTime, parisParts } from "@/lib/time";
import { bookingAction } from "../../../actions";
import { getSetting } from "@/lib/settings";
import { reminderAt } from "@/lib/reminder";

/** Petit panneau déroulant (formulaire) sous un bouton ou une étape. */
function Pop({ trigger, children, align = "left", className = "" }: { trigger: ReactNode; children: ReactNode; align?: "left" | "right"; className?: string }) {
  return (
    <details className={`group relative ${className}`}>
      <summary className="h-full list-none [&::-webkit-details-marker]:hidden">{trigger}</summary>
      <div className={`absolute z-30 mt-2 w-[min(300px,85vw)] rounded-3xl border border-line bg-ivory p-5 shadow-[0_24px_60px_-30px_rgba(42,29,29,.5)] ${align === "right" ? "right-0" : "left-0"}`}>
        {children}
      </div>
    </details>
  );
}

type StepState = "done" | "todo" | "auto" | "locked";

/** Visuel d'une étape du suivi (numéro, titre, sous-titre, action). */
function StepFace({ n, title, sub, state, hint }: { n: number; title: string; sub?: string; state: StepState; hint?: string }) {
  const done = state === "done";
  const clickable = done ? !!hint : state === "todo";
  return (
    <div
      className={`flex h-full min-h-[150px] flex-col rounded-3xl border p-4 text-left transition-all ${
        done
          ? "border-bordeaux bg-bordeaux text-ivory"
          : state === "todo"
            ? "border-bordeaux/40 bg-ivory"
            : "border-line bg-cream/60 text-soft"
      } ${clickable ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-28px_rgba(123,15,31,.7)]" : ""}`}
    >
      <div className="flex items-center gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${done ? "bg-ivory text-bordeaux" : state === "todo" ? "bg-bordeaux text-ivory" : "border border-line"}`}>
          {done ? "✓" : n}
        </span>
        <span className="font-display text-xl leading-tight">{title}</span>
      </div>
      <div className={`mt-3 text-xs leading-snug ${done ? "text-ivory/75" : ""}`}>{sub}</div>
      {hint && <div className={`mt-auto pt-3 text-[0.68rem] uppercase tracking-[0.12em] ${done ? "text-blush" : "text-bordeaux"}`}>{hint} →</div>}
    </div>
  );
}

export default async function BookingDetail({ params, searchParams }: PageProps<"/admin/reservations/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const error = typeof sp.erreur === "string" ? sp.erreur : "";
  const b = await db.booking.findUnique({
    where: { id },
    include: { client: { include: { referredBy: { select: { id: true, firstName: true, lastName: true } } } }, service: true, emails: { orderBy: { createdAt: "desc" } } },
  });
  if (!b) notFound();
  const act = bookingAction.bind(null, b.id);
  const options = JSON.parse(b.optionsJson) as { name: string; priceCents: number }[];
  const rest = b.totalCents - b.paidOnlineCents;
  // Paiement Stripe remboursable (pi_… = paiement réel ; les paiements simulés ou sur place ne passent pas par Stripe)
  const stripePaid = !!b.paymentRef?.startsWith("pi_");
  const refundable = stripePaid ? Math.max(0, b.paidOnlineCents - b.refundedCents) : 0;
  const stripeLink = stripePaid ? `https://dashboard.stripe.com/${process.env.STRIPE_SECRET_KEY?.startsWith("sk_test") ? "test/" : ""}payments/${b.paymentRef}` : "";
  const { date, time } = parisParts(b.startsAt);
  const [label, cls] = statusBadge(b);
  const thanks = b.emails.find((e) => e.kind === "THANKS");
  const confirmMail = b.emails.find((e) => e.kind === "CONFIRMATION");
  const reminder = b.emails.find((e) => e.kind === "REMINDER");
  const closed = ["CANCELLED", "NO_SHOW"].includes(b.status);
  const plannedReminder = b.status === "CONFIRMED" ? reminderAt(b.startsAt, b.confirmedAt ?? b.createdAt, await getSetting("email")) : null;
  const mins = Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60000);
  const durationLabel = mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? String(mins % 60).padStart(2, "0") : ""}` : `${mins} min`;
  // Change à chaque action : les panneaux se referment et les formulaires reprennent les bonnes valeurs.
  const version = [b.status, b.lateFeeCents, b.startsAt.getTime(), b.clientConfirmedAt?.getTime(), b.emails.length].join("-");

  return (
    <div className="max-w-5xl">
      <Link href="/admin/reservations" className="text-sm text-soft hover:text-bordeaux">← Réservations</Link>
      {error && <p className="mt-3 rounded-2xl bg-blush px-5 py-3 text-sm text-bordeaux">{error}</p>}

      {/* En-tête */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">{b.client.firstName} {b.client.lastName}</h1>
          <p className="mt-1 text-soft first-letter:uppercase">{b.service.name} · {fmtDateTime(b.startsAt)}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-sm ${cls}`}>{label}</span>
      </div>

      {/* Le rendez-vous en un coup d'œil */}
      <div className="mt-6 flex flex-col gap-5 rounded-[2rem] border border-line bg-ivory p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex w-24 shrink-0 flex-col items-center rounded-3xl bg-bordeaux py-3 text-ivory">
          <span className="text-[0.7rem] uppercase tracking-[0.18em] text-blush">{fmtDate(b.startsAt, { weekday: "short" }).replace(".", "")}</span>
          <span className="font-display text-5xl leading-none">{fmtDate(b.startsAt, { day: "numeric" })}</span>
          <span className="text-[0.7rem] uppercase tracking-[0.14em] text-blush">{fmtDate(b.startsAt, { month: "short" }).replace(".", "")}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-3xl leading-tight first-letter:uppercase">{fmtDate(b.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
          <div className="mt-1 text-lg">
            <span className="font-medium text-bordeaux">{fmtTime(b.startsAt)} → {fmtTime(b.endsAt)}</span>
            <span className="text-soft"> · {durationLabel}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-cream px-3 py-1">{b.service.name}</span>
            {options.map((o) => <span key={o.name} className="rounded-full bg-cream px-3 py-1">+ {o.name}</span>)}
            {b.surchargeCents > 0 && <span className="rounded-full bg-blush px-3 py-1 text-bordeaux">Soirée +{euros(b.surchargeCents)}</span>}
          </div>
        </div>
        <div className="shrink-0 border-t border-line pt-4 text-left sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0 sm:text-right">
          <div className="text-xs text-soft">Total</div>
          <div className="font-display text-4xl text-bordeaux">{euros(b.totalCents)}</div>
          <div className="text-xs text-soft">dont payé en ligne {euros(b.paidOnlineCents)}</div>
        </div>
      </div>

      {/* Barre du haut : retard, absente, appeler (+ déplacer / annuler dans « Plus ») */}
      {["CONFIRMED", "AWAITING"].includes(b.status) && (
        <div key={`bar-${version}`} className="mt-6 flex flex-wrap items-center gap-2">
          {b.status === "CONFIRMED" && (<>
          <Pop trigger={<span className="btn btn-ghost btn-sm">Retard{b.lateFeeCents ? ` · +${euros(b.lateFeeCents)}` : ""} ▾</span>}>
            <form action={act} className="space-y-2">
              <input type="hidden" name="action" value="late" />
              {[["0", "Pas de retard"], ["5", "10 min · +5 €"], ["10", "15 min · +10 €"]].map(([v, l]) => (
                <label key={v} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-cream px-4 py-2.5 text-sm">
                  <input type="radio" name="lateFee" value={v} defaultChecked={b.lateFeeCents === Number(v) * 100} className="accent-[var(--bordeaux)]" /> {l}
                </label>
              ))}
              <p className="text-xs text-soft">À partir de 20 min : marque la cliente absente.</p>
              <Save className="w-full">Appliquer</Save>
            </form>
          </Pop>
          <form action={act}>
            <input type="hidden" name="action" value="noshow" />
            <Confirm message={`Marquer la cliente absente ? Elle reçoit un e-mail (${b.paymentMode === "FULL" ? "son paiement reste acquis" : "l'acompte reste acquis"}).`}>Absente</Confirm>
          </form>
          </>)}
          {b.client.phone && <a href={`tel:${b.client.phone}`} className="btn btn-ghost btn-sm">Appeler</a>}
          <Pop align="right" className="ml-auto" trigger={<span className="btn btn-sm cursor-pointer text-soft hover:text-bordeaux">Plus ⋯</span>}>
            <form action={act} className="space-y-2">
              <input type="hidden" name="action" value="move" />
              <div className="label">Déplacer le rendez-vous</div>
              <input type="date" name="date" defaultValue={date} className="field" />
              <input type="time" name="time" defaultValue={time} step={300} className="field" />
              <Save className="w-full">Déplacer</Save>
            </form>
            <form action={act} className="mt-4 space-y-2 border-t border-line pt-4">
              <input type="hidden" name="action" value="cancel" />
              {refundable > 0 && (
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input type="checkbox" name="refund" defaultChecked className="accent-[var(--bordeaux)]" />
                  Rembourser {euros(refundable)} sur sa carte (Stripe)
                </label>
              )}
              <Confirm className="w-full text-left text-sm text-cherry" message={refundable > 0 ? "Annuler ce rendez-vous ? Si la case est cochée, la cliente est remboursée sur sa carte. Elle reçoit un e-mail." : "Annuler ce rendez-vous ? La cliente reçoit un e-mail indiquant que l'acompte lui sera remboursé."}>
                Annuler le rendez-vous (de ma part)
              </Confirm>
            </form>
          </Pop>
        </div>
      )}

      {/* Suivi : 4 étapes, cliquables, chacune envoie l'e-mail correspondant */}
      {closed ? (
        <p className="mt-6 rounded-3xl bg-cream px-5 py-4 text-sm text-soft">
          {b.status === "CANCELLED" ? "Rendez-vous annulé." : "Cliente absente : elle a reçu l'e-mail d'absence (acompte conservé)."}
        </p>
      ) : (
        <div key={`steps-${version}`} className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* 1. Confirmé par moi : envoie l'adresse exacte */}
          {b.status === "PENDING_PAYMENT" ? (
            <Pop trigger={<StepFace n={1} title="Confirmé" state="todo" sub="Paiement pas encore reçu" hint="Valider le paiement" />}>
              <form action={act} className="space-y-3">
                <input type="hidden" name="action" value="markPaid" />
                <label className="block"><span className="label">Montant reçu (€)</span><input name="amount" defaultValue={b.depositCents / 100} className="field" /></label>
                <p className="text-xs text-soft">La réservation passe « À confirmer ».</p>
                <Save className="w-full">Valider le paiement</Save>
              </form>
            </Pop>
          ) : b.status === "AWAITING" ? (
            <form action={act} className="h-full">
              <input type="hidden" name="action" value="confirmBooking" />
              <Confirm className="block h-full w-full" message="Confirmer ce rendez-vous ? La cliente reçoit l'e-mail de confirmation avec l'adresse exacte et les infos pratiques.">
                <StepFace n={1} title="Confirmer" state="todo" sub={`Réservation reçue le ${fmtDateTime(b.createdAt)}, ${b.paidOnlineCents <= 0 ? "rien à payer" : b.paymentMode === "FULL" ? `totalité payée (${euros(b.paidOnlineCents)})` : `acompte payé (${euros(b.paidOnlineCents)})`}`} hint="Confirmer le RDV" />
              </Confirm>
            </form>
          ) : (
            <form action={act} className="h-full">
              <input type="hidden" name="action" value="resendConfirmation" />
              <Confirm className="block h-full w-full" message="Renvoyer l'e-mail de confirmation (adresse exacte) à la cliente ?">
                <StepFace n={1} title="Confirmé" state="done" sub={`Adresse envoyée${confirmMail ? ` le ${fmtDateTime(confirmMail.createdAt)}` : ""}`} hint={b.status === "CONFIRMED" ? "Renvoyer" : undefined} />
              </Confirm>
            </form>
          )}

          {/* 2. Rappel : validé d'office si la cliente a déjà confirmé sa venue (plus besoin de rappel) */}
          {b.clientConfirmedAt ? (
            <StepFace
              n={2}
              title="Rappel"
              state="done"
              sub={reminder ? `Envoyé le ${fmtDateTime(reminder.createdAt)}` : `Plus nécessaire : venue confirmée par la cliente le ${fmtDateTime(b.clientConfirmedAt)}`}
            />
          ) : b.status === "CONFIRMED" ? (
            <form action={act} className="h-full">
              <input type="hidden" name="action" value="sendReminder" />
              <Confirm className="block h-full w-full" message="Envoyer maintenant le rappel avec le bouton « Je confirme ma venue » ?">
                <StepFace
                  n={2}
                  title="Rappel"
                  state={reminder ? "done" : "todo"}
                  sub={
                    reminder
                      ? `Envoyé le ${fmtDateTime(reminder.createdAt)}`
                      : plannedReminder
                        ? `Partira le ${fmtDateTime(plannedReminder)}`
                        : "Pas de rappel automatique (rendez-vous trop proche)"
                  }
                  hint={reminder ? "Renvoyer" : "Envoyer maintenant"}
                />
              </Confirm>
            </form>
          ) : (
            <StepFace n={2} title="Rappel" state={reminder ? "done" : "locked"} sub={reminder ? `Envoyé le ${fmtDateTime(reminder.createdAt)}` : "Après ta confirmation"} />
          )}

          {/* 3. Venue confirmée : automatique, par la cliente */}
          <StepFace
            n={3}
            title="Venue confirmée"
            state={b.clientConfirmedAt ? "done" : "auto"}
            sub={b.clientConfirmedAt ? `Par la cliente le ${fmtDateTime(b.clientConfirmedAt)}` : "Automatique quand la cliente clique dans l'e-mail"}
          />

          {/* 4. Pose terminée → e-mail « merci + avis » */}
          {b.status === "CONFIRMED" ? (
            <Pop align="right" trigger={<StepFace n={4} title="Pose terminée" state="todo" sub="Envoie l'e-mail « merci + avis »" hint="Terminer" />}>
              <form action={act} className="space-y-3">
                <input type="hidden" name="action" value="complete" />
                <label className="block"><span className="label">Encaissé sur place (€)</span><input name="paidOnSite" defaultValue={(rest + b.lateFeeCents) / 100} className="field" /></label>
                {b.lateFeeCents > 0 && <p className="text-xs text-soft">Dont retard : {euros(b.lateFeeCents)}</p>}
                <p className="text-xs text-soft">La cliente reçoit « merci + avis » et sa carte fidélité avance.</p>
                <Save className="w-full">Pose terminée</Save>
              </form>
            </Pop>
          ) : b.status === "COMPLETED" ? (
            <form action={act} className="h-full">
              <input type="hidden" name="action" value="resendThanks" />
              <Confirm className="block h-full w-full" message="Renvoyer l'e-mail « merci + avis » ?">
                <StepFace n={4} title="Pose terminée" state="done" sub={thanks ? `Merci + avis envoyé le ${fmtDateTime(thanks.createdAt)}` : "Terminée"} hint="Renvoyer le merci" />
              </Confirm>
            </form>
          ) : (
            <StepFace n={4} title="Pose terminée" state="locked" sub="Après ta confirmation" />
          )}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card grid gap-6 p-6 sm:grid-cols-2">
            <div>
              <div className="label">Prestation</div>
              <div className="font-display text-2xl">{b.service.name}</div>
              {options.map((o) => <div key={o.name} className="text-sm text-soft">+ {o.name} ({euros(o.priceCents)})</div>)}
            </div>
            <div className="space-y-1 text-sm">
              <div className="label">Paiement</div>
              <div>Total : <strong>{euros(b.totalCents)}</strong>{b.discountCents > 0 && <span className="text-cherry"> ({b.discountLabel.startsWith("Code promo ") ? "" : "cadeau "}-{euros(b.discountCents)} : {b.discountLabel})</span>}</div>
              <div>Mode : {b.paymentMode === "FULL" ? "totalité" : `acompte ${euros(b.depositCents)}`}</div>
              <div>
                Payé en ligne : {euros(b.paidOnlineCents)}{" "}
                {stripeLink ? (
                  <a href={stripeLink} target="_blank" rel="noreferrer" className="text-xs text-soft underline">voir dans Stripe ↗</a>
                ) : (
                  b.paymentRef && <span className="text-xs text-soft">({b.paymentRef})</span>
                )}
              </div>
              {b.refundedCents > 0 && <div className="text-cherry">Remboursé sur la carte : {euros(b.refundedCents)}</div>}
              {refundable > 0 && (
                <Pop trigger={<span className="text-xs text-soft underline">Rembourser…</span>}>
                  <form action={act} className="space-y-2">
                    <input type="hidden" name="action" value="refund" />
                    <label className="block">
                      <span className="label">Montant à rembourser (€)</span>
                      <input name="amount" defaultValue={(refundable / 100).toFixed(2).replace(".00", "")} className="field" />
                    </label>
                    <p className="text-xs text-soft">Maximum {euros(refundable)}. Le remboursement arrive sur sa carte sous 5 à 10 jours.</p>
                    <Confirm className="btn btn-primary btn-sm w-full" message="Rembourser ce montant sur la carte de la cliente ? C'est définitif.">Rembourser</Confirm>
                  </form>
                </Pop>
              )}
              {b.surchargeCents > 0 && <div>Majoration soirée : +{euros(b.surchargeCents)} (incluse)</div>}
              {b.lateFeeCents > 0 && <div className="text-cherry">Retard : +{euros(b.lateFeeCents)}</div>}
              {b.status === "CANCELLED" || b.status === "NO_SHOW" ? (
                <div className="text-soft">Gardé : {euros(b.paidOnlineCents - b.refundedCents)}</div>
              ) : b.status === "COMPLETED" ? (
                <div>Encaissé sur place : {euros(b.paidOnSiteCents)}</div>
              ) : (
                <div>Reste sur place : <strong className="text-bordeaux">{euros(rest + b.lateFeeCents)}</strong></div>
              )}
            </div>
            {b.clientNote && <div className="rounded-2xl bg-cream p-4 text-sm sm:col-span-2"><div className="label">Message de la cliente</div>{b.clientNote}</div>}
            {b.inspirationUrl && (
              <div className="sm:col-span-2">
                <div className="label">Inspi</div>
                <a href={b.inspirationUrl} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.inspirationUrl} alt="Inspiration" className="h-56 rounded-2xl object-cover" />
                </a>
              </div>
            )}
          </div>

          <form action={act} className="card space-y-3 p-6">
            <input type="hidden" name="action" value="note" />
            <label className="block"><span className="label">Note privée</span><textarea name="adminNote" defaultValue={b.adminNote} className="field min-h-24" /></label>
            <Save />
          </form>

          <div className="card p-6">
            <div className="label">E-mails de ce rendez-vous</div>
            <ul className="divide-y divide-line text-sm">
              {b.emails.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/admin/emails/${e.id}`} className="hover:text-bordeaux">{e.subject}</Link>
                  <span className="shrink-0 text-xs text-soft">{fmtDateTime(e.createdAt)} · {e.status === "PREVIEW" ? "aperçu" : e.status === "SENT" ? "envoyé" : "échec"}</span>
                </li>
              ))}
              {b.emails.length === 0 && <li className="py-2 text-soft">Aucun</li>}
            </ul>
          </div>
        </div>

        <div className="card h-fit space-y-1 p-6 text-sm">
          <div className="label">Cliente</div>
          <Link href={`/admin/clientes/${b.clientId}`} className="font-display text-2xl text-bordeaux hover:underline">{b.client.firstName} {b.client.lastName}</Link>
          <div>{b.client.email}</div>
          <div>{b.client.phone}</div>
          {b.client.instagram && <div>{b.client.instagram}</div>}
          {b.client.allergies && <div className="text-cherry">Allergies : {b.client.allergies}</div>}
          {b.client.referredBy && (
            <div className="pt-3 text-sm">
              🍒 Parrainée par{" "}
              <Link href={`/admin/clientes/${b.client.referredBy.id}`} className="underline hover:text-bordeaux">
                {`${b.client.referredBy.firstName} ${b.client.referredBy.lastName}`.trim()}
              </Link>
              <span className="block text-xs text-soft">Cadeau pour les deux après sa 1re pose terminée.</span>
            </div>
          )}
          <div className="pt-3 text-xs text-soft">Règles acceptées le {fmtDateTime(b.rulesAcceptedAt)}</div>
        </div>
      </div>
    </div>
  );
}
