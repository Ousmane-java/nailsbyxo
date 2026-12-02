"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { adminSend } from "@/lib/upload-client";
import { askConfirm } from "@/components/ConfirmDialog";

export function Save({ children = "Enregistrer", className = "" }: { children?: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`btn btn-primary btn-sm ${className}`}>
      {pending ? "Enregistrement…" : children}
    </button>
  );
}

/** Bouton d'envoi d'un formulaire, avec la fenêtre de confirmation moderne avant d'agir. */
export function Confirm({ children, message, className = "btn btn-ghost btn-sm", danger, confirmLabel }: { children: ReactNode; message: string; className?: string; danger?: boolean; confirmLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={className}
      onClick={async (e) => {
        e.preventDefault();
        const button = e.currentTarget;
        const form = button.form;
        if (form && (await askConfirm({ message, danger, confirmLabel }))) form.requestSubmit(button);
      }}
    >
      {children}
    </button>
  );
}

/** Champ média : envoi d'une image/vidéo, l'URL est stockée dans un input caché `name`. */
/**
 * Envoi d'un fichier. Avec autoSave, le formulaire est enregistré dès que le fichier est envoyé
 * (ou retiré) : pas besoin de penser à cliquer sur « Enregistrer ».
 */
export function MediaInput({ name, label, value, accept = "image/*,video/*", autoSave = false }: { name: string; label: string; value: string; accept?: string; autoSave?: boolean }) {
  const [url, setUrl] = useState(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saveTick, setSaveTick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const isVideo = /\.(mp4|webm|mov)$/i.test(url);

  // Après la mise à jour du champ caché : on envoie le formulaire.
  useEffect(() => {
    if (saveTick) box.current?.closest("form")?.requestSubmit();
  }, [saveTick]);

  function change(next: string) {
    setUrl(next);
    window.dispatchEvent(new CustomEvent("media-change", { detail: { name, url: next } }));
    if (autoSave) setSaveTick((n) => n + 1);
  }

  async function upload(file: File) {
    setBusy(true);
    setErr("");
    try {
      const data = await adminSend("/api/admin/upload", file);
      if (data.url) change(data.url);
      else setErr("Envoi impossible, réessaie.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Envoi impossible, vérifie ta connexion.");
    }
    setBusy(false);
  }

  return (
    <div ref={box}>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-center gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-cream text-xs text-soft">
          {url ? (
            isVideo ? (
              <video src={url} className="h-full w-full object-cover" muted autoPlay loop playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="" className="h-full w-full object-cover" />
            )
          ) : (
            "Aucun"
          )}
        </div>
        <div className="flex flex-col items-start gap-2">
          <label className="btn btn-ghost btn-sm cursor-pointer">
            {busy ? "Envoi…" : url ? "Remplacer" : "Choisir un fichier"}
            <input type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
          {url && (
            <button type="button" onClick={() => change("")} className="text-xs text-soft underline">
              Retirer
            </button>
          )}
          {err && <span className="text-xs text-cherry">{err}</span>}
          {autoSave && url && !busy && !err && <span className="text-xs text-soft">Enregistré automatiquement</span>}
        </div>
      </div>
    </div>
  );
}

export function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative h-6 w-11 rounded-full bg-line transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-bordeaux peer-checked:after:translate-x-5" />
      {label}
    </label>
  );
}
