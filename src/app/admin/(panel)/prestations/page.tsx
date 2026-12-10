import Link from "next/link";
import { PageHead } from "@/components/admin/AdminShell";
import { getCategoryPhotos } from "@/lib/categories";
import { getSetting } from "@/lib/settings";
import { Confirm, MediaInput, Save, Toggle } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { euros } from "@/lib/money";
import { deleteCategory, deleteOption, deleteService, saveCategory, saveOption, saveService } from "../../actions";

export default async function PrestationsAdmin() {
  const categories = await db.category.findMany({
    orderBy: { position: "asc" },
    include: { services: { orderBy: { position: "asc" }, include: { options: true, _count: { select: { media: true } } } } },
  });

  // Cartes de l'accueil : en photo seulement si toutes les catégories affichées en ont une
  const shown = categories.filter((c) => c.services.some((x) => x.active));
  const [photos, chosen] = await Promise.all([getCategoryPhotos(shown.map((c) => c.id)), getSetting("categoryPhotos")]);
  // Une carte par univers sur l'accueil (catégories sans univers : une carte chacune)
  const cards = new Map<string, string[]>();
  shown.forEach((c) => { const k = c.universe || c.name; cards.set(k, [...(cards.get(k) ?? []), c.id]); });
  const missing = [...cards].filter(([, ids]) => !ids.some((id) => photos[id])).map(([name]) => ({ name }));
  const universes = [...new Set(categories.map((c) => c.universe).filter(Boolean))];

  return (
    <div className="max-w-5xl space-y-8">
      <PageHead title="Prestations" sub="Univers, catégories, prix, durées, options et photos. La durée sert à calculer les créneaux." />

      {universes.length > 0 && (
        <nav className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <a key={c.id} href={`#cat-${c.id}`} className="rounded-full border border-line bg-ivory px-3 py-1.5 text-xs hover:border-bordeaux">
              {c.universe ? <span className="text-soft">{c.universe} · </span> : null}{c.name} <span className="text-soft">({c.services.length})</span>
            </a>
          ))}
        </nav>
      )}
      <datalist id="univers">{universes.map((u) => <option key={u} value={u} />)}</datalist>

      <div className={`rounded-2xl px-5 py-4 text-sm ${missing.length ? "bg-cream" : "bg-blush text-bordeaux"}`}>
        <strong className="font-medium">Cartes « Prestations » de l&apos;accueil :</strong>{" "}
        {missing.length
          ? `une carte par univers, affichées en texte car ${missing.length > 1 ? "ces univers n'ont" : "cet univers n'a"} pas encore de photo : ${missing.map((c) => c.name).join(", ")}. Elles passeront toutes en photo dès que chaque univers en aura une.`
          : "une carte par univers, affichées en photo ✓."}
        <span className="mt-1 block text-xs text-soft">
          La photo d&apos;un univers = celle de sa première catégorie qui en a une (tes réalisations liées, ★ Accueil en priorité, ou la photo choisie ci-dessous).
        </span>
      </div>

      {categories.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} className="card scroll-mt-24 p-6">
          <form action={saveCategory} className="flex flex-wrap items-end gap-4">
            <input type="hidden" name="id" value={c.id} />
            <label className="block w-full sm:w-44"><span className="label">Univers</span><input name="universe" list="univers" defaultValue={c.universe} placeholder="ex. Ongles" className="field" /></label>
            <label className="block flex-1"><span className="label">Catégorie</span><input name="name" defaultValue={c.name} className="field font-display !text-xl" /></label>
            <label className="block w-24"><span className="label">Ordre</span><input name="position" type="number" defaultValue={c.position} className="field" /></label>
            <Save />
            <div className="w-full sm:w-auto">
              <MediaInput autoSave name="photo" label="Photo de la catégorie (accueil)" value={chosen.byId[c.id] ?? ""} accept="image/*" />
              <p className="mt-1 text-xs text-soft">
                {chosen.byId[c.id]
                  ? "Choisie à la main. « Retirer » = photo automatique."
                  : photos[c.id]
                    ? "Automatique : une de tes réalisations. Tu peux en choisir une autre."
                    : "Aucune photo : ajoute des réalisations à cette catégorie, ou choisis-en une."}
              </p>
            </div>
          </form>
          {c.services.length === 0 && (
            <form action={deleteCategory.bind(null, c.id)} className="mt-2"><Confirm message="Supprimer cette catégorie ?">Supprimer la catégorie</Confirm></form>
          )}

          <div className="mt-6 space-y-3">
            {c.services.map((s) => (
              <details key={s.id} className="rounded-2xl border border-line bg-cream">
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                  <span className={s.active ? "" : "text-soft line-through"}>{s.name}</span>
                  <span className="text-sm text-soft">{s.priceFrom ? "dès " : ""}{euros(s.priceCents)}{s.compareAtCents ? ` (au lieu de ${euros(s.compareAtCents)})` : ""} · {s.durationMin} min</span>
                </summary>
                <div className="border-t border-line p-4">
                  <form action={saveService} className="grid gap-4 sm:grid-cols-2">
                    <input type="hidden" name="id" value={s.id} />
                    <label className="block"><span className="label">Nom</span><input name="name" defaultValue={s.name} className="field" /></label>
                    <label className="block">
                      <span className="label">Catégorie</span>
                      <select name="categoryId" defaultValue={c.id} className="field">{categories.map((cc) => <option key={cc.id} value={cc.id}>{cc.name}</option>)}</select>
                    </label>
                    <label className="block sm:col-span-2"><span className="label">Description</span><input name="description" defaultValue={s.description} className="field" /></label>
                    <label className="block"><span className="label">Prix (€)</span><input name="price" defaultValue={s.priceCents / 100} className="field" /></label>
                    <label className="block"><span className="label">Ancien prix barré (€, promo · vide = aucun)</span><input name="compareAt" defaultValue={s.compareAtCents ? s.compareAtCents / 100 : ""} className="field" /></label>
                    <div className="flex items-end"><Toggle name="priceFrom" label="Afficher « à partir de »" defaultChecked={s.priceFrom} /></div>
                    <label className="block"><span className="label">Durée (min)</span><input name="duration" type="number" defaultValue={s.durationMin} className="field" /></label>
                    <label className="block"><span className="label">Prochaine visite conseillée (jours, 0 = non)</span><input name="rebookDays" type="number" defaultValue={s.rebookDays} className="field" /></label>
                    <label className="block"><span className="label">Ordre</span><input name="position" type="number" defaultValue={s.position} className="field" /></label>
                    <div>
                      <MediaInput name="imageUrl" label="Photo principale" value={s.imageUrl ?? ""} accept="image/*" />
                      <p className="mt-2 text-xs text-soft">
                        Vide = la 1re réalisation liée. {s._count.media} réalisation(s) liée(s) ·{" "}
                        <Link href="/admin/galerie" className="underline">gérer</Link>
                      </p>
                    </div>
                    <div className="flex items-end"><Toggle name="active" label="Visible sur le site" defaultChecked={s.active} /></div>
                    <div className="flex gap-3 sm:col-span-2"><Save /></div>
                  </form>
                  <form action={deleteService.bind(null, s.id)} className="mt-3"><Confirm message="Supprimer cette prestation ? (si elle a déjà été réservée, elle sera seulement masquée)">Supprimer</Confirm></form>

                  <div className="mt-6">
                    <div className="label">Options</div>
                    <div className="space-y-2">
                      {s.options.map((o) => (
                        <div key={o.id} className="flex flex-wrap items-end gap-2">
                          <form action={saveOption} className="flex flex-1 flex-wrap items-end gap-2">
                            <input type="hidden" name="id" value={o.id} />
                            <input name="name" defaultValue={o.name} className="field !w-44 !py-1.5" />
                            <label className="text-xs text-soft">€ <input name="price" defaultValue={o.priceCents / 100} className="field !w-20 !py-1.5" /></label>
                            <label className="text-xs text-soft">+min <input name="extraMinutes" type="number" defaultValue={o.extraMinutes} className="field !w-20 !py-1.5" /></label>
                            <Toggle name="active" label="" defaultChecked={o.active} />
                            <Save>OK</Save>
                          </form>
                          <form action={deleteOption.bind(null, o.id)}><Confirm message="Supprimer cette option ?">×</Confirm></form>
                        </div>
                      ))}
                      <form action={saveOption} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="serviceId" value={s.id} />
                        <input type="hidden" name="active" value="on" />
                        <input name="name" placeholder="Nouvelle option" className="field !w-44 !py-1.5" />
                        <label className="text-xs text-soft">€ <input name="price" className="field !w-20 !py-1.5" /></label>
                        <label className="text-xs text-soft">+min <input name="extraMinutes" type="number" defaultValue={0} className="field !w-20 !py-1.5" /></label>
                        <Save>+ Ajouter</Save>
                      </form>
                    </div>
                  </div>
                </div>
              </details>
            ))}
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-bordeaux">+ Ajouter une prestation</summary>
            <form action={saveService} className="mt-3 grid gap-3 sm:grid-cols-4">
              <input type="hidden" name="categoryId" value={c.id} />
              <input type="hidden" name="active" value="on" />
              <input type="hidden" name="position" value={c.services.length} />
              <input name="name" placeholder="Nom" required className="field sm:col-span-2" />
              <input name="price" placeholder="Prix €" required className="field" />
              <input type="hidden" name="rebookDays" value="21" />
              <input name="duration" type="number" placeholder="Durée min" required className="field" />
              <div><Save>Ajouter</Save></div>
            </form>
          </details>
        </section>
      ))}

      <form action={saveCategory} className="card flex flex-wrap items-end gap-3 p-6">
        <label className="block w-full sm:w-44"><span className="label">Univers</span><input name="universe" list="univers" placeholder="ex. Cils" className="field" /></label>
        <label className="block flex-1"><span className="label">Nouvelle catégorie</span><input name="name" required className="field" /></label>
        <input type="hidden" name="position" value={categories.length} />
        <Save>Créer</Save>
      </form>
    </div>
  );
}
