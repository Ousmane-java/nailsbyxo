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
  const [uploadService, setUploadService] = useState("");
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
    setJobs((j) => [...j, ...files.map((f) => ({ name: f.name, status: "wait" as const }))]);
    for (const [k, original] of files.entries()) {
      const at = start0 + k;
      const set = (patch: Partial<Job>) => setJobs((j) => j.map((x, i) => (i === at ? { ...x, ...patch } : x)));
      set({ status: "send" });
      try {
        let file = original;
        if (/^(heic|heif)$/.test(extOf(file)) || /heic|heif/.test(file.type)) file = await heicToJpeg(file);
        const extra: Record<string, string | Blob> = {};
        if (uploadService) extra.serviceId = uploadService;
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
        set({ status: "ok" });
      } catch (e) {
        set({ status: "error", error: e instanceof Error ? e.message : "Envoi impossible" });
      }
    }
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
  function move(id: string, d: number) {
    const i = items.findIndex((m) => m.id === id);
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    start(() => reorderMedia(next.map((m) => m.id)));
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
              Glisse tes photos et vidéos ici, ou choisis-les. Plusieurs d&apos;un coup. Les photos sont allégées, remises dans le bon sens, et leur position GPS est effacée.
            </p>
          </div>
          <label className="block w-full sm:w-72">
            <span className="label">Les lier directement à</span>
            <ServiceSelect categories={categories} value={uploadService} onChange={setUploadService} empty="— Aucune prestation —" />
          </label>
          <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => input.current?.click()}>
            + Choisir des fichiers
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
      </div>

      {/* Actions groupées */}
      {selected.length > 0 && (
        <div className="sticky top-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm text-ivory shadow-xl">
          <span className="mr-2">{selected.length} sélectionnée(s)</span>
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
            <button type="button" className="underline" onClick={() => setSelected([])}>Annuler</button>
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
              : "Glisse une photo pour changer l'ordre (c'est l'ordre de la galerie). Clique dessus pour la classer."}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {shown.map((m) => (
              <div
                key={m.id}
                draggable={!filtered}
                onDragStart={() => setDragId(m.id)}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  dragOver(m.id);
                }}
                onDragEnd={dragEnd}
                className={`group relative overflow-hidden rounded-2xl border bg-cream transition ${selected.includes(m.id) ? "border-bordeaux ring-2 ring-bordeaux" : "border-line"} ${dragId === m.id ? "opacity-40" : ""} ${m.published ? "" : "opacity-60"}`}
              >
                <button type="button" onClick={() => setEditing(m.id)} className="block w-full text-left">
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
                <div className="pointer-events-none absolute left-2 right-11 top-2 flex flex-wrap gap-1">
                  {m.type === "video" && <span className="rounded-full bg-ink/70 px-2 py-0.5 text-[0.65rem] text-ivory">▶ Vidéo</span>}
                  {m.featured && <span className="rounded-full bg-bordeaux px-2 py-0.5 text-[0.65rem] text-ivory">★ Accueil</span>}
                  {!m.published && <span className="rounded-full bg-ink/70 px-2 py-0.5 text-[0.65rem] text-ivory">Masquée</span>}
                </div>
                <label className="absolute right-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-ivory/90 shadow">
                  <input type="checkbox" checked={selected.includes(m.id)} onChange={() => toggleSel(m.id)} className="accent-[var(--bordeaux)]" aria-label="Sélectionner" />
                </label>
                {!filtered && (
                  <div className="absolute bottom-[3.4rem] right-2 hidden gap-1 group-hover:flex">
                    <button type="button" onClick={() => move(m.id, -1)} className="rounded-full bg-ivory/90 px-2 text-xs shadow" aria-label="Avancer">←</button>
                    <button type="button" onClick={() => move(m.id, 1)} className="rounded-full bg-ivory/90 px-2 text-xs shadow" aria-label="Reculer">→</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <TagManager tags={tags} setTags={setTags} items={items} setItems={setItems} />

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
    <div className="card space-y-4 p-6">
      <div>
        <h2 className="font-display text-2xl">Styles</h2>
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
