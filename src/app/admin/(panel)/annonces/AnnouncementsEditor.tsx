"use client";

import { useState, useTransition } from "react";
import type { Announcement } from "@/lib/settings";
import { saveAnnouncements } from "../../actions";
import { askConfirm } from "@/components/ConfirmDialog";

const PRESETS = [
  { name: "Bordeaux", bg: "#7b0f1f", fg: "#fbf7f2" },
  { name: "Cerise", bg: "#b0162e", fg: "#fbf7f2" },
  { name: "Poudré", bg: "#e9cbc3", fg: "#7b0f1f" },
  { name: "Crème", bg: "#f4ece3", fg: "#2a1d1d" },
  { name: "Noir", bg: "#2a1d1d", fg: "#fbf7f2" },
  { name: "Or", bg: "#b8925a", fg: "#fbf7f2" },
];

const blank = (): Announcement => ({
  id: crypto.randomUUID(),
  text: "",
  linkLabel: "Réserver",
  linkUrl: "/reserver",
  style: "bar",
  bg: "#7b0f1f",
  fg: "#fbf7f2",
  active: true,
  startDate: "",
  endDate: "",
});

export default function AnnouncementsEditor({ initial }: { initial: Announcement[] }) {
  const [items, setItems] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const update = (id: string, patch: Partial<Announcement>) => {
    setSaved(false);
    setItems((list) => list.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };
  const save = () => start(async () => { await saveAnnouncements(items); setSaved(true); });

  return (
    <div className="space-y-6">
      {items.map((a) => (
        <div key={a.id} className="card space-y-5 p-6">
          {/* Aperçu */}
          <div>
            <div className="label">Aperçu</div>
            {a.style === "bar" ? (
              <div style={{ background: a.bg, color: a.fg }} className="rounded-2xl px-6 py-2.5 text-center text-[0.8rem] tracking-[0.04em]">
                {a.text || "Ton message ici"} {a.linkUrl && <span className="ml-2 underline underline-offset-4">{a.linkLabel || "En savoir plus"}</span>}
              </div>
            ) : (
              <div style={{ background: a.bg, color: a.fg }} className="mx-auto max-w-sm rounded-[2rem] p-6 text-center">
                <div className="font-signature text-3xl">Élite Beauté</div>
                <p className="mt-2 font-display text-xl">{a.text || "Ton message ici"}</p>
                {a.linkUrl && <div className="mt-3 text-sm underline underline-offset-4">{a.linkLabel || "En savoir plus"}</div>}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="label">Message</span>
              <textarea value={a.text} maxLength={240} onChange={(e) => update(a.id, { text: e.target.value })} className="field min-h-16" placeholder="Ex. Fermeture du 24 au 27 décembre 🎄 · Nouvelle collection Saint-Valentin 💋" />
            </label>
            <label className="block"><span className="label">Texte du lien</span><input value={a.linkLabel} onChange={(e) => update(a.id, { linkLabel: e.target.value })} className="field" /></label>
            <label className="block"><span className="label">Lien (vide = aucun)</span><input value={a.linkUrl} onChange={(e) => update(a.id, { linkUrl: e.target.value })} className="field" placeholder="/reserver" /></label>

            <div>
              <span className="label">Affichage</span>
              <div className="inline-flex rounded-full border border-line bg-cream p-1">
                {(["bar", "popup"] as const).map((st) => (
                  <button key={st} type="button" onClick={() => update(a.id, { style: st })} className={`rounded-full px-4 py-1.5 text-sm ${a.style === st ? "bg-bordeaux text-ivory" : ""}`}>
                    {st === "bar" ? "Bandeau en haut" : "Pop-up"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="label">Du (facultatif)</span><input type="date" value={a.startDate} onChange={(e) => update(a.id, { startDate: e.target.value })} className="field" /></label>
              <label className="block"><span className="label">Au (facultatif)</span><input type="date" value={a.endDate} onChange={(e) => update(a.id, { endDate: e.target.value })} className="field" /></label>
            </div>

            <div className="sm:col-span-2">
              <span className="label">Couleurs</span>
              <div className="flex flex-wrap items-center gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => update(a.id, { bg: p.bg, fg: p.fg })}
                    style={{ background: p.bg, color: p.fg }}
                    className={`rounded-full border px-4 py-1.5 text-xs ${a.bg === p.bg && a.fg === p.fg ? "ring-2 ring-bordeaux ring-offset-2" : "border-line"}`}
                  >
                    {p.name}
                  </button>
                ))}
                <label className="ml-2 flex items-center gap-2 text-xs text-soft">
                  Fond <input type="color" value={a.bg} onChange={(e) => update(a.id, { bg: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-line" />
                </label>
                <label className="flex items-center gap-2 text-xs text-soft">
                  Texte <input type="color" value={a.fg} onChange={(e) => update(a.id, { fg: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-line" />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-line pt-4">
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={a.active} onChange={(e) => update(a.id, { active: e.target.checked })} className="h-4 w-4 accent-[var(--bordeaux)]" />
              Affichée sur le site
            </label>
            <button type="button" onClick={async () => {
                if (!(await askConfirm("Supprimer cette annonce ? Elle disparaîtra du site après « Enregistrer et publier »."))) return;
                setSaved(false);
                setItems((l) => l.filter((x) => x.id !== a.id));
              }} className="text-sm text-cherry">
              Supprimer
            </button>
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => { setSaved(false); setItems((l) => [...l, blank()]); }} className="btn btn-ghost btn-sm">+ Nouvelle annonce</button>
        <button type="button" onClick={save} disabled={pending} className="btn btn-primary btn-sm">{pending ? "Enregistrement…" : "Enregistrer et publier"}</button>
        {saved && <span className="text-sm text-bordeaux">✓ En ligne sur le site</span>}
      </div>
    </div>
  );
}
