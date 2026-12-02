"use client";

import { useState, useTransition } from "react";
import { translateAllMissing } from "../../actions";

/** Bouton : traduit en anglais tous les textes du site qui n'ont pas encore de version anglaise. */
export default function TranslateAll({ enabled }: { enabled: boolean }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={!enabled || pending}
        onClick={() =>
          start(async () => {
            const r = await translateAllMissing();
            setMsg(r.ok ? (r.count ? `✓ ${r.count} texte(s) traduit(s)` : "✓ Tout est déjà traduit") : r.error ?? "Erreur");
          })
        }
        className="btn btn-ghost btn-sm"
      >
        {pending ? "Traduction en cours…" : "Traduire tout le site en anglais"}
      </button>
      {msg && <span className="text-sm text-bordeaux">{msg}</span>}
    </div>
  );
}
