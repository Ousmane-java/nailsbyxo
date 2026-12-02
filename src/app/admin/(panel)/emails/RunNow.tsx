"use client";

import { useState, useTransition } from "react";
import { runAutomationsNow } from "../../actions";

export default function RunNow() {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Record<string, number> | null>(null);
  return (
    <div className="text-right">
      <button
        disabled={pending}
        onClick={() => start(async () => setRes(await runAutomationsNow()))}
        className="btn btn-primary btn-sm"
      >
        {pending ? "En cours…" : "Lancer les envois maintenant"}
      </button>
      {res && (
        <p className="mt-2 text-xs text-soft">
          {Object.keys(res).length ? Object.entries(res).map(([k, v]) => `${k} : ${v}`).join(" · ") : "Rien à envoyer pour le moment."}
        </p>
      )}
    </div>
  );
}
