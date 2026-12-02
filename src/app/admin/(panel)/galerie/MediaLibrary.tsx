"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { bulkMedia, deleteMedia, deleteTag, reorderMedia, saveTag, updateMedia } from "../../actions";
import { extOf, isVideoFile } from "@/lib/image-client";
import { adminSend } from "@/lib/upload-client";
import { askConfirm } from "@/components/ConfirmDialog";

type M = {
  id: string;
  type: "image" | "video";
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  caption: string;
  serviceId: string | null;
  tagIds: string[];
  featured: boolean;
  published: boolean;
};
type Cat = { id: string; name: string; services: { id: string; name: string; active: boolean }[] };
type TagT = { id: string; name: string };
type Job = { name: string; status: "wait" | "send" | "ok" | "error"; error?: string };

// ---------- Préparation des fichiers dans le navigateur (avant envoi)


function toBlob(canvas: HTMLCanvasElement, type: string, q: number) {
  return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("conversion"))), type, q));
}

/** Photo iPhone (HEIC) : convertie en JPEG ici, car le serveur ne sait pas la lire. Safari sait la décoder. */
async function heicToJpeg(file: File) {
  try {
    const bmp = await createImageBitmap(file);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    c.getContext("2d")!.drawImage(bmp, 0, 0);
    const blob = await toBlob(c, "image/jpeg", 0.92);
    return new File([blob], file.name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
  } catch {
    throw new Error("photo iPhone (HEIC) illisible par ce navigateur : ouvre l'admin dans Safari, ou exporte-la en JPEG.");
  }
}

/** Image d'aperçu d'une vidéo : une image prise au début du film. */
async function videoPoster(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error("vidéo illisible"));
      setTimeout(() => rej(new Error("délai dépassé")), 15000);
    });
    v.currentTime = Math.min(0.6, (v.duration || 1) / 2);
    await new Promise<void>((res) => {
      v.onseeked = () => res();
      setTimeout(res, 3000);
    });
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    return await toBlob(c, "image/jpeg", 0.86);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- Composant

export default function MediaLibrary({ initial, categories, tags: initialTags }: { initial: M[]; categories: Cat[]; tags: TagT[] }) {
  const [items, setItems] = useState(initial);
  const [tags, setTags] = useState(initialTags);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [batch, setBatch] = useState<string[] | null>(null); // réalisations à classer d'un coup (juste envoyées, ou « à classer »)
  const [selecting, setSelecting] = useState(false);
  const [fService, setFService] = useState("");
  const [fTag, setFTag] = useState("");
  const [fState, setFState] = useState<"" | "unsorted" | "featured" | "hidden" | "video">("");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const services = useMemo(() => categories.flatMap((c) => c.services), [categories]);
  const serviceName = (id: string | null) => services.find((s) => s.id === id)?.name ?? "";
  const tagName = (id: string) => tags.find((t) => t.id === id)?.name ?? "";
  const filtered = !!(fService || fTag || fState);
  const shown = items.filter(
    (m) =>
      (!fService || (fService === "none" ? !m.serviceId : m.serviceId === fService)) &&
      (!fTag || m.tagIds.includes(fTag)) &&
      (fState !== "unsorted" || (!m.serviceId && !m.tagIds.length)) &&
      (fState !== "featured" || m.featured) &&
      (fState !== "hidden" || !m.published) &&
      (fState !== "video" || m.type === "video"),
  );
  const unsorted = items.filter((m) => !m.serviceId && !m.tagIds.length).length;

  // ----- Envoi
  async function upload(files: File[]) {
    if (!files.length) return;
    const start0 = jobs.length;
    const added: string[] = [];
    setJobs((j) => [...j, ...files.map((f) => ({ name: f.name, status: "wait" as const }))]);
    for (const [k, original] of files.entries()) {
      const at = start0 + k;
      const set = (patch: Partial<Job>) => setJobs((j) => j.map((x, i) => (i === at ? { ...x, ...patch } : x)));
      set({ status: "send" });
      try {
        let file = original;
        if (/^(heic|heif)$/.test(extOf(file)) || /heic|heif/.test(file.type)) file = await heicToJpeg(file);
        const extra: Record<string, string | Blob> = {};
        if (isVideoFile(file)) {
          const poster = await videoPoster(file);
          if (poster) extra.poster = new File([poster], "poster.jpg", { type: "image/jpeg" });
        }
        const data = await adminSend("/api/admin/media", file, extra);
        setItems((list) => [
          {
            id: data.id, type: data.type, url: data.url, thumbUrl: data.thumbUrl, width: data.width, height: data.height,
            caption: "", serviceId: data.serviceId, tagIds: [], featured: false, published: true,
          },
          ...list,
        ]);
        added.push(data.id);
        set({ status: "ok" });
      } catch (e) {
        set({ status: "error", error: e instanceof Error ? e.message : "Envoi impossible" });
      }
    }
    if (added.length) setBatch(added); // on enchaîne : prestation et styles pour tout le lot
  }

  /** Classe un lot : prestation, styles, accueil (fenêtre « Classer ces réalisations »). */
  function classify(ids: string[], c: { serviceId: string | null; tagIds: string[]; featured: boolean }) {
    patchLocal(ids, (m) => ({ ...m, serviceId: c.serviceId ?? m.serviceId, tagIds: [...new Set([...m.tagIds, ...c.tagIds])], featured: c.featured || m.featured }));
    start(async () => {
      if (c.serviceId) await bulkMedia(ids, { serviceId: c.serviceId });
      for (const t of c.tagIds) await bulkMedia(ids, { addTagId: t });
      if (c.featured) await bulkMedia(ids, { featured: true });
    });
    setBatch(null);
  }

  // ----- Modifications
  const patchLocal = (ids: string[], f: (m: M) => M) => setItems((list) => list.map((m) => (ids.includes(m.id) ? f(m) : m)));
  function bulk(op: Parameters<typeof bulkMedia>[1], local: (m: M) => M) {
    patchLocal(selected, local);
    start(() => bulkMedia(selected, op));
  }
  async function remove(ids: string[]) {
    if (!(await askConfirm(ids.length > 1 ? `Supprimer ces ${ids.length} réalisations ? Les photos et vidéos seront effacées définitivement.` : "Supprimer cette réalisation ? La photo ou la vidéo sera effacée définitivement."))) return;
    setItems((list) => list.filter((m) => !ids.includes(m.id)));
    setSelected((s) => s.filter((id) => !ids.includes(id)));
    if (editing && ids.includes(editing)) setEditing(null);
    start(() => deleteMedia(ids));
  }
  const toggleSel = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  // ----- Ordre (glisser-déposer)
  function dragOver(targetId: string) {
    if (!dragId || dragId === targetId) return;
    setItems((list) => {
      const from = list.findIndex((m) => m.id === dragId);
      const to = list.findIndex((m) => m.id === targetId);
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }
  function dragEnd() {
    setDragId(null);
    start(() => reorderMedia(items.map((m) => m.id)));
  }


  const current = items.find((m) => m.id === editing) ?? null;
  return (
    <div className="space-y-8">
      {/* Dépôt */}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          upload(Array.from(e.dataTransfer.files));
        }}
        className={`card border-2 border-dashed p-6 transition-colors sm:p-8 ${over ? "border-bordeaux bg-blush/40" : "border-line"}`}
      >
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
          <div className="flex-1">
            <h2 className="font-display text-2xl">Ajouter des réalisations</h2>
            <p className="mt-1 text-sm text-soft">
              Choisis plusieurs photos et vidéos d&apos;un coup (ou glisse-les ici). Ensuite, tu indiques la prestation et les styles pour tout le lot.
            </p>
          </div>
          <button type="button" className="btn btn-primary shrink-0" onClick={() => input.current?.click()}>
            + Ajouter des photos et vidéos
          </button>
          <input
            ref={input}
            type="file"
            multiple
            accept="image/*,video/*,.heic,.heif"
            className="hidden"
            onChange={(e) => {
              upload(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </div>
        {jobs.length > 0 && (
          <div className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between text-xs text-soft">
              <span>
                {jobs.filter((j) => j.status === "ok").length} / {jobs.length} envoyé(s)
                {jobs.some((j) => j.status === "error") && ` · ${jobs.filter((j) => j.status === "error").length} erreur(s)`}
              </span>
              {jobs.every((j) => j.status === "ok" || j.status === "error") && (
                <button type="button" className="underline" onClick={() => setJobs([])}>
                  Effacer la liste
                </button>
              )}
            </div>
            {jobs.map((j, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-5 text-center">{j.status === "ok" ? "✓" : j.status === "error" ? "✕" : j.status === "send" ? "…" : "·"}</span>
                <span className={`truncate ${j.status === "error" ? "text-cherry" : j.status === "ok" ? "text-soft" : ""}`}>
                  {j.name}
                  {j.error ? ` — ${j.error}` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Réalisations pas encore classées */}
      {unsorted > 0 && !batch && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blush px-5 py-4 text-sm text-bordeaux">
          <span>
            <strong className="font-medium">{unsorted} réalisation{unsorted > 1 ? "s" : ""} à classer</strong> : sans prestation ni style, elle{unsorted > 1 ? "s" : ""} n&apos;apparai{unsorted > 1 ? "ssent" : "t"} dans aucun filtre du site.
          </span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setBatch(items.filter((m) => !m.serviceId && !m.tagIds.length).map((m) => m.id))}>
            Les classer
          </button>
        </div>
      )}

      {/* Filtres */}
      <div className="flex flex-wrap items-end gap-3">
        <label className="block w-full sm:w-64">
          <span className="label">Prestation</span>
          <select value={fService} onChange={(e) => setFService(e.target.value)} className="field">
            <option value="">Toutes</option>
            <option value="none">Sans prestation</option>
            {categories.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {c.services.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block w-full sm:w-48">
          <span className="label">Style</span>
          <select value={fTag} onChange={(e) => setFTag(e.target.value)} className="field">
            <option value="">Tous</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["", "Tout"],
              ["unsorted", `À classer${unsorted ? ` (${unsorted})` : ""}`],
              ["featured", "★ Accueil"],
              ["hidden", "Masquées"],
              ["video", "Vidéos"],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setFState(v)} className={`rounded-full border px-3.5 py-1.5 text-xs transition-colors ${fState === v ? "border-bordeaux bg-bordeaux text-ivory" : "border-line hover:border-bordeaux"}`}>
              {l}
            </button>
          ))}
        </div>
        {filtered && (
          <button type="button" className="pb-2 text-xs underline" onClick={() => { setFService(""); setFTag(""); setFState(""); }}>
            Retirer les filtres
          </button>
        )}
        {items.length > 0 && (
          <button
            type="button"
            className={`btn btn-sm ml-auto ${selecting ? "btn-primary" : "btn-ghost"}`}
            onClick={() => {
              setSelecting((v) => !v);
              setSelected([]);
            }}
          >
            {selecting ? "Terminer la sélection" : "Sélectionner"}
          </button>
        )}
      </div>

      {/* Actions groupées */}
      {selecting && selected.length === 0 && (
        <p className="rounded-2xl bg-cream px-5 py-3 text-sm text-soft">Touche les photos à sélectionner, puis choisis quoi faire.</p>
      )}
      {selecting && selected.length > 0 && (
        <div className="sticky top-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm text-ivory shadow-xl">
          <span className="mr-2">{selected.length} sélectionnée(s)</span>
          <button type="button" className="rounded-full bg-ivory px-3 py-1.5 text-xs text-ink" onClick={() => setBatch(selected)}>Classer…</button>
          <select className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" value="" onChange={(e) => e.target.value && bulk({ serviceId: e.target.value === "none" ? null : e.target.value }, (m) => ({ ...m, serviceId: e.target.value === "none" ? null : e.target.value }))}>
            <option value="">Lier à une prestation…</option>
            <option value="none">— Aucune —</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" value="" onChange={(e) => e.target.value && bulk({ addTagId: e.target.value }, (m) => ({ ...m, tagIds: m.tagIds.includes(e.target.value) ? m.tagIds : [...m.tagIds, e.target.value] }))}>
            <option value="">+ Style…</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" value="" onChange={(e) => e.target.value && bulk({ removeTagId: e.target.value }, (m) => ({ ...m, tagIds: m.tagIds.filter((t) => t !== e.target.value) }))}>
            <option value="">− Style…</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button type="button" className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" onClick={() => bulk({ featured: true }, (m) => ({ ...m, featured: true }))}>★ Accueil</button>
          <button type="button" className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" onClick={() => bulk({ featured: false }, (m) => ({ ...m, featured: false }))}>☆ Retirer de l&apos;accueil</button>
          <button type="button" className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" onClick={() => bulk({ published: false }, (m) => ({ ...m, published: false }))}>Masquer</button>
          <button type="button" className="rounded-full bg-ivory/10 px-3 py-1.5 text-xs" onClick={() => bulk({ published: true }, (m) => ({ ...m, published: true }))}>Afficher</button>
          <button type="button" className="rounded-full bg-cherry px-3 py-1.5 text-xs" onClick={() => remove(selected)}>Supprimer</button>
          <span className="ml-auto flex gap-3 text-xs">
            <button type="button" className="underline" onClick={() => setSelected(shown.map((m) => m.id))}>Tout sélectionner</button>
            <button type="button" className="underline" onClick={() => setSelected([])}>Tout désélectionner</button>
          </span>
        </div>
      )}

      {/* Grille */}
      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-10 text-center text-sm text-soft">Aucune réalisation pour l&apos;instant. Dépose tes premières photos ci-dessus 🤍</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-soft">Aucune réalisation avec ces filtres.</p>
      ) : (
        <>
          <p className="text-xs text-soft">
            {filtered
              ? `${shown.length} résultat(s). Retire les filtres pour changer l'ordre.`
              : selecting
                ? "Mode sélection : touche les photos à choisir."
                : "Clique sur une photo pour la modifier. Glisse-la pour changer l'ordre de la galerie."}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {shown.map((m) => (
              <div
                key={m.id}
                draggable={!filtered && !selecting}
                onDragStart={() => setDragId(m.id)}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  dragOver(m.id);
                }}
                onDragEnd={dragEnd}
                className={`group relative overflow-hidden rounded-2xl border bg-cream transition ${selected.includes(m.id) ? "border-bordeaux ring-2 ring-bordeaux" : "border-line"} ${dragId === m.id ? "opacity-40" : ""} ${m.published ? "" : "opacity-60"}`}
              >
                <button type="button" onClick={() => (selecting ? toggleSel(m.id) : setEditing(m.id))} className="block w-full text-left">
                  {m.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.thumbUrl} alt="" className="aspect-[4/5] w-full object-cover" loading="lazy" draggable={false} />
                  ) : (
                    <video src={m.url} className="aspect-[4/5] w-full object-cover" muted playsInline preload="metadata" />
                  )}
                  <div className="space-y-1 p-2.5">
                    <div className={`truncate text-xs ${m.serviceId ? "" : "text-cherry"}`}>{serviceName(m.serviceId) || "Sans prestation"}</div>
                    <div className="truncate text-[0.7rem] text-soft">{m.tagIds.map(tagName).join(" · ") || "Aucun style"}</div>
                  </div>
                </button>
                <div className={`pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1 ${selecting ? "right-11" : "right-2"}`}>
                  {m.type === "video" && <span className="rounded-full bg-ink/70 px-2 py-0.5 text-[0.65rem] text-ivory">▶ Vidéo</span>}
                  {m.featured && <span className="rounded-full bg-bordeaux px-2 py-0.5 text-[0.65rem] text-ivory">★ Accueil</span>}
                  {!m.published && <span className="rounded-full bg-ink/70 px-2 py-0.5 text-[0.65rem] text-ivory">Masquée</span>}
                </div>
                {selecting && (
                  <span className={`pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm shadow ${selected.includes(m.id) ? "border-bordeaux bg-bordeaux text-ivory" : "border-ivory bg-ivory/70"}`} aria-hidden>
                    {selected.includes(m.id) ? "✓" : ""}
                  </span>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <details className="card p-6">
        <summary className="cursor-pointer font-display text-xl">Gérer les styles ({tags.length})</summary>
        <div className="mt-4">
          <TagManager tags={tags} setTags={setTags} items={items} setItems={setItems} />
        </div>
      </details>

      {batch && batch.length > 0 && (
        <ClassifyBatch
          items={items.filter((m) => batch.includes(m.id))}
          categories={categories}
          tags={tags}
          onDone={(c) => classify(batch, c)}
          onLater={() => setBatch(null)}
        />
      )}

      {current && (
        <Editor
          key={current.id}
          m={current}
          tags={tags}
          categories={categories}
          onClose={() => setEditing(null)}
          onNav={(d) => {
            const i = shown.findIndex((x) => x.id === current.id);
            const next = shown[i + d];
            if (next) setEditing(next.id);
          }}
          onSave={(patch) => {
            patchLocal([current.id], (m) => ({ ...m, ...patch }));
            start(() => updateMedia(current.id, patch));
          }}
          onDelete={() => remove([current.id])}
        />
      )}
    </div>
  );
}

function ServiceSelect({ categories, value, onChange, empty }: { categories: Cat[]; value: string; onChange: (v: string) => void; empty: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="field">
      <option value="">{empty}</option>
      {categories.map((c) => (
        <optgroup key={c.id} label={c.name}>
          {c.services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.active ? "" : " (masquée)"}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

// ---------- Fiche d'une réalisation

function Editor({
  m, tags, categories, onClose, onNav, onSave, onDelete,
}: {
  m: M;
  tags: TagT[];
  categories: Cat[];
  onClose: () => void;
  onNav: (d: number) => void;
  onSave: (patch: Partial<M> & { serviceId?: string | null }) => void;
  onDelete: () => void;
}) {
  const [caption, setCaption] = useState(m.caption);
  const root = useRef<HTMLDivElement>(null);
  // Focus sur la fenêtre à l'ouverture seulement (pour Échap et les flèches), jamais pendant la saisie
  useEffect(() => root.current?.focus(), []);
  // Fermer enregistre aussi la légende en cours de saisie
  const close = () => {
    if (caption !== m.caption) onSave({ caption });
    onClose();
  };
  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
        if ((e.target as HTMLElement).tagName === "INPUT") return;
        if (e.key === "ArrowRight") onNav(1);
        if (e.key === "ArrowLeft") onNav(-1);
      }}
      tabIndex={-1}
      ref={root}
    >
      <div onClick={(e) => e.stopPropagation()} className="grid max-h-[94svh] w-full max-w-5xl overflow-auto rounded-t-3xl bg-ivory sm:rounded-3xl md:grid-cols-[1.2fr_1fr]">
        <div className="relative flex items-center justify-center bg-ink">
          {m.type === "video" ? (
            <video src={m.url} poster={m.thumbUrl || undefined} controls playsInline className="max-h-[60svh] w-full object-contain md:max-h-[86svh]" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.url} alt="" className="max-h-[60svh] w-full object-contain md:max-h-[86svh]" />
          )}
          <button type="button" onClick={() => onNav(-1)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-ivory/80 px-3 py-1.5" aria-label="Précédente">←</button>
          <button type="button" onClick={() => onNav(1)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-ivory/80 px-3 py-1.5" aria-label="Suivante">→</button>
        </div>
        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between">
            <h2 className="font-display text-2xl">Classer la réalisation</h2>
            <button type="button" onClick={close} className="text-2xl leading-none" aria-label="Fermer">×</button>
          </div>
          <label className="block">
            <span className="label">Prestation</span>
            <ServiceSelect categories={categories} value={m.serviceId ?? ""} onChange={(v) => onSave({ serviceId: v || null })} empty="— Aucune —" />
            <span className="mt-1 block text-xs text-soft">La photo apparaît aussi sur cette prestation, et « Réserver ce look » la propose.</span>
          </label>
          <div>
            <span className="label">Styles</span>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => {
                const on = m.tagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSave({ tagIds: on ? m.tagIds.filter((x) => x !== t.id) : [...m.tagIds, t.id] })}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${on ? "border-bordeaux bg-bordeaux text-ivory" : "border-line hover:border-bordeaux"}`}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block">
            <span className="label">Légende (facultatif)</span>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              onBlur={() => caption !== m.caption && onSave({ caption })}
              placeholder="Ex. French rose poudré"
              maxLength={200}
              className="field"
            />
            <span className="mt-1 block text-xs text-soft">Traduite automatiquement en anglais.</span>
          </label>
          <div className="space-y-3 border-t border-line pt-4 text-sm">
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={m.featured} onChange={(e) => onSave({ featured: e.target.checked })} className="h-4 w-4 accent-[var(--bordeaux)]" />
              ★ Mettre en avant sur l&apos;accueil
            </label>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={m.published} onChange={(e) => onSave({ published: e.target.checked })} className="h-4 w-4 accent-[var(--bordeaux)]" />
              Visible sur le site
            </label>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-4">
            <button type="button" onClick={onDelete} className="text-sm text-cherry underline">Supprimer</button>
            <button type="button" onClick={close} className="btn btn-primary btn-sm">Terminé</button>
          </div>
          <p className="text-xs text-soft">Chaque changement est enregistré tout de suite.</p>
        </div>
      </div>
    </div>
  );
}

// ---------- Styles (filtres de la galerie)

function TagManager({ tags, setTags, items, setItems }: { tags: TagT[]; setTags: (t: TagT[]) => void; items: M[]; setItems: (f: (l: M[]) => M[]) => void }) {
  const [name, setName] = useState("");
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const count = (id: string) => items.filter((m) => m.tagIds.includes(id)).length;

  const submit = (id: string | null, value: string) =>
    start(async () => {
      const r = await saveTag(id, value);
      if (!r.ok || !r.tag) return setErr(r.error ?? "Erreur");
      setErr("");
      setTags(id ? tags.map((t) => (t.id === id ? r.tag! : t)) : [...tags, r.tag]);
      setName("");
      setEdit(null);
    });

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-soft">Ce sont les filtres de la galerie (en plus des prestations). Renomme-les ou ajoute les tiens ; l&apos;anglais est traduit automatiquement.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {tags.map((t) =>
          edit?.id === t.id ? (
            <form key={t.id} className="flex gap-1" onSubmit={(e) => { e.preventDefault(); submit(t.id, edit.name); }}>
              <input autoFocus value={edit.name} onChange={(e) => setEdit({ id: t.id, name: e.target.value })} className="field !w-40 !py-1 text-sm" />
              <button className="btn btn-primary btn-sm" disabled={pending}>OK</button>
              <button type="button" className="px-2 text-xs underline" onClick={() => setEdit(null)}>Annuler</button>
            </form>
          ) : (
            <span key={t.id} className="flex items-center gap-2 rounded-full border border-line bg-cream py-1 pl-3.5 pr-2 text-sm">
              <button type="button" onClick={() => setEdit({ id: t.id, name: t.name })} title="Renommer">{t.name}</button>
              <span className="text-xs text-soft">{count(t.id)}</span>
              <button
                type="button"
                className="text-soft hover:text-cherry"
                aria-label={`Supprimer ${t.name}`}
                onClick={async () => {
                  if (!(await askConfirm(`Supprimer le style « ${t.name} » ? Les réalisations restent, sans ce style.`))) return;
                  setTags(tags.filter((x) => x.id !== t.id));
                  setItems((l) => l.map((m) => ({ ...m, tagIds: m.tagIds.filter((x) => x !== t.id) })));
                  start(() => deleteTag(t.id));
                }}
              >
                ×
              </button>
            </span>
          ),
        )}
      </div>
      <form className="flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); submit(null, name); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouveau style (ex. Ombré)" className="field" />
        <button className="btn btn-ghost btn-sm shrink-0" disabled={!name.trim() || pending}>Ajouter</button>
      </form>
      {err && <p className="text-xs text-cherry">{err}</p>}
    </div>
  );
}

// ---------- Classer un lot (juste après l'envoi, ou les réalisations « à classer »)

function ClassifyBatch({
  items, categories, tags, onDone, onLater,
}: {
  items: M[];
  categories: Cat[];
  tags: TagT[];
  onDone: (c: { serviceId: string | null; tagIds: string[]; featured: boolean }) => void;
  onLater: () => void;
}) {
  // Si tout le lot a déjà la même prestation, on la propose d'office
  const same = items.every((m) => m.serviceId && m.serviceId === items[0]?.serviceId) ? items[0].serviceId : null;
  const [serviceId, setServiceId] = useState<string | null>(same);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [featured, setFeatured] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => root.current?.focus(), []);
  const n = items.length;
  const photos = items.filter((m) => m.type === "image").length;
  const videos = n - photos;

  return (
    <div
      ref={root}
      tabIndex={-1}
      onKeyDown={(e) => e.key === "Escape" && onLater()}
      className="confirm-backdrop fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-0 outline-none backdrop-blur-md sm:items-center sm:p-6"
    >
      <div role="dialog" aria-modal="true" aria-labelledby="classify-title" className="confirm-card flex max-h-[94svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-ivory shadow-2xl sm:rounded-3xl">
        <div className="border-b border-line px-6 pb-4 pt-6 sm:px-8">
          <h2 id="classify-title" className="font-display text-3xl">
            Classer {n > 1 ? `ces ${n} réalisations` : "cette réalisation"}
          </h2>
          <p className="mt-1 text-sm text-soft">
            {[photos && `${photos} photo${photos > 1 ? "s" : ""}`, videos && `${videos} vidéo${videos > 1 ? "s" : ""}`].filter(Boolean).join(" et ")} · tout le lot reçoit la même prestation et les mêmes styles.
          </p>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {items.slice(0, 14).map((m) => (
              <span key={m.id} className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-cream">
                {m.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.thumbUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <video src={m.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                )}
                {m.type === "video" && <span className="absolute bottom-1 left-1 rounded-full bg-ink/70 px-1.5 text-[0.6rem] text-ivory">▶</span>}
              </span>
            ))}
            {n > 14 && <span className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl bg-cream text-xs text-soft">+{n - 14}</span>}
          </div>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-8">
          <div>
            <div className="label">1 · Quelle prestation ?</div>
            <div className="space-y-4">
              {categories.map((c) => (
                <div key={c.id}>
                  <div className="mb-2 text-xs uppercase tracking-wider text-soft">{c.name}</div>
                  <div className="flex flex-wrap gap-2">
                    {c.services.map((sv) => {
                      const on = serviceId === sv.id;
                      return (
                        <button
                          key={sv.id}
                          type="button"
                          onClick={() => setServiceId(on ? null : sv.id)}
                          className={`rounded-2xl border px-4 py-2.5 text-sm transition-colors ${on ? "border-bordeaux bg-bordeaux text-ivory" : "border-line bg-cream hover:border-bordeaux"}`}
                        >
                          {on ? "✓ " : ""}
                          {sv.name}
                          {sv.active ? "" : " (masquée)"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="label">2 · Quels styles ? (plusieurs possibles)</div>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => {
                const on = tagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTagIds((l) => (on ? l.filter((x) => x !== t.id) : [...l, t.id]))}
                    className={`rounded-full border px-4 py-2 text-sm transition-colors ${on ? "border-bordeaux bg-bordeaux text-ivory" : "border-line hover:border-bordeaux"}`}
                  >
                    {on ? "✓ " : ""}
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
            <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="h-4 w-4 accent-[var(--bordeaux)]" />
            ★ Mettre {n > 1 ? "ces réalisations" : "cette réalisation"} en avant sur l&apos;accueil
          </label>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <button type="button" onClick={onLater} className="btn btn-ghost btn-sm">
            Plus tard
          </button>
          <button
            type="button"
            disabled={!serviceId && !tagIds.length && !featured}
            onClick={() => onDone({ serviceId, tagIds, featured })}
            className="btn btn-primary"
          >
            Classer {n > 1 ? `les ${n}` : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
