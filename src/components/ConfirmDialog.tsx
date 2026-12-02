"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// Fenêtre de confirmation moderne (remplace le confirm() du navigateur) :
// centrée, page floutée derrière, Échap = retour, Entrée = valider.
// Utilisation : if (await askConfirm({ message: "Supprimer ce code ?" })) { … }

export type ConfirmOptions = {
  /** Texte complet ; s'il contient « ? », ce qui précède devient le titre. */
  message: string;
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Action risquée (suppression, annulation, remboursement) : bouton rouge. */
  danger?: boolean;
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let current: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function askConfirm(opts: ConfirmOptions | string): Promise<boolean> {
  const o = typeof opts === "string" ? { message: opts } : opts;
  current?.resolve(false); // une seule fenêtre à la fois
  return new Promise((resolve) => {
    current = { ...o, resolve };
    emit();
  });
}

function close(ok: boolean) {
  const c = current;
  current = null;
  emit();
  c?.resolve(ok);
}

const VERBS = ["Confirmer", "Supprimer", "Rembourser", "Renvoyer", "Envoyer", "Débloquer", "Retirer", "Désactiver", "Publier", "Masquer", "Annuler", "Marquer"];
const DANGER = /^(Supprimer|Annuler|Rembourser|Retirer|Désactiver|Marquer|Ce code a déjà servi)/i;

/** Titre, texte et libellés tirés du message (« Confirmer ce rendez-vous ? La cliente reçoit… »). */
function parts(o: ConfirmOptions) {
  const q = o.message.indexOf("?");
  const title = o.title ?? (q > 0 ? o.message.slice(0, q + 1).trim() : o.message);
  const body = o.title ? o.message : q > 0 ? o.message.slice(q + 1).trim() : "";
  const verb = VERBS.find((v) => title.startsWith(v));
  const confirmLabel = o.confirmLabel ?? (verb === "Marquer" ? "Oui, confirmer" : verb === "Annuler" ? "Oui, annuler" : verb ?? "Confirmer");
  return { title, body, confirmLabel, danger: o.danger ?? DANGER.test(o.message) };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** À placer une fois dans la page (layout de l'admin). */
export function ConfirmHost() {
  const pending = useSyncExternalStore(subscribe, () => current, () => null);
  const ok = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pending) return;
    const prev = document.activeElement as HTMLElement | null;
    ok.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(false);
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [pending]);

  if (!pending) return null;
  const p = parts(pending);

  return createPortal(
    <div className="confirm-backdrop fixed inset-0 z-[200] flex items-center justify-center bg-ink/35 p-4 backdrop-blur-md" onMouseDown={() => close(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={p.body ? "confirm-body" : undefined}
        onMouseDown={(e) => e.stopPropagation()}
        className="confirm-card w-full max-w-md rounded-[1.75rem] bg-ivory p-7 shadow-[0_40px_80px_-30px_rgba(42,10,15,.55)] sm:p-8"
      >
        <div className={`mb-5 flex h-11 w-11 items-center justify-center rounded-full text-lg ${p.danger ? "bg-blush text-cherry" : "bg-cream text-bordeaux"}`} aria-hidden>
          {p.danger ? "!" : "✓"}
        </div>
        <h2 id="confirm-title" className="font-display text-2xl leading-snug sm:text-[1.7rem]">
          {p.title}
        </h2>
        {p.body && (
          <p id="confirm-body" className="mt-3 text-sm leading-relaxed text-soft">
            {p.body}
          </p>
        )}
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => close(false)} className="btn btn-ghost btn-sm">
            {pending.cancelLabel ?? "Retour"}
          </button>
          <button
            ref={ok}
            type="button"
            onClick={() => close(true)}
            className={`btn btn-sm ${p.danger ? "bg-cherry text-ivory hover:bg-bordeaux" : "btn-primary"}`}
          >
            {p.confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
