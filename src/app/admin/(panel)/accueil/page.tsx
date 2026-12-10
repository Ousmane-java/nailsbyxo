import { PageHead } from "@/components/admin/AdminShell";
import { MediaInput, Save } from "@/components/admin/ui";
import { getSetting } from "@/lib/settings";
import { saveFaq, saveHero, saveRules, saveSite } from "../../actions";
import HeroTypePicker from "./HeroTypePicker";
import Link from "next/link";

export default async function AccueilAdmin() {
  const [hero, site, booking, faq] = await Promise.all([getSetting("hero"), getSetting("site"), getSetting("booking"), getSetting("faq")]);
  return (
    <div className="max-w-4xl space-y-8">
      <PageHead title="Site & accueil" sub="Tout ce qui s'affiche sur le site public. Écris en français : la version anglaise du site (/en) est traduite automatiquement à l'enregistrement." />

      <form action={saveHero} className="card space-y-5 p-6">
        <h2 className="font-display text-2xl">Grand visuel d&apos;accueil</h2>
        <HeroTypePicker defaultValue={hero.mediaType} />
        <div className="grid gap-5 sm:grid-cols-3">
          <MediaInput autoSave name="videoUrl" label="Vidéo (mp4, 200 Mo max)" value={hero.videoUrl} accept="video/*" />
          <MediaInput autoSave name="imageUrl" label="Image" value={hero.imageUrl} accept="image/*" />
          <MediaInput autoSave name="posterUrl" label="Image de secours (pendant le chargement de la vidéo)" value={hero.posterUrl} accept="image/*" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="label">Petit titre</span><input name="eyebrow" defaultValue={hero.eyebrow} className="field" /></label>
          <label className="block"><span className="label">Texte du bouton</span><input name="ctaLabel" defaultValue={hero.ctaLabel} className="field" /></label>
          <label className="block sm:col-span-2"><span className="label">Titre</span><input name="title" defaultValue={hero.title} className="field" /></label>
          <label className="block sm:col-span-2"><span className="label">Sous-titre (facultatif)</span><input name="subtitle" defaultValue={hero.subtitle} placeholder="Laisse vide pour ne rien afficher" className="field" /></label>
          <label className="block">
            <span className="label">Voile sombre sur le visuel : {hero.overlay} %</span>
            <input type="range" name="overlay" min={0} max={80} defaultValue={hero.overlay} className="w-full accent-[var(--bordeaux)]" />
          </label>
        </div>
        <Save />
      </form>

      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-display text-2xl">Galerie (Client cam)</h2>
          <p className="text-sm text-soft">Les photos et vidéos de tes réalisations se gèrent dans l&apos;onglet Réalisations. Celles marquées « ★ Accueil » s&apos;affichent ici, sur l&apos;accueil.</p>
        </div>
        <Link href="/admin/galerie" className="btn btn-primary btn-sm">Gérer les réalisations →</Link>
      </div>

      <form action={saveSite} className="card grid gap-4 p-6 sm:grid-cols-2">
        <h2 className="font-display text-2xl sm:col-span-2">Infos du salon & à propos</h2>
        <input type="hidden" name="brandName" value={site.brandName} />
        <label className="block sm:col-span-2"><span className="label">Accroche (pied de page)</span><input name="tagline" defaultValue={site.tagline} className="field" /></label>
        <label className="block"><span className="label">Adresse du salon (affichée sur le site)</span><input name="areaLabel" defaultValue={site.areaLabel} className="field" /></label>
        <label className="block"><span className="label">Instagram (identifiant)</span><input name="instagram" defaultValue={site.instagram} placeholder="elite_beaute11" className="field" /></label>
        <label className="block"><span className="label">TikTok (identifiant)</span><input name="tiktok" defaultValue={site.tiktok} placeholder="elitebeauteparis11" className="field" /></label>
        <label className="block"><span className="label">Horaires affichés</span><input name="hoursLabel" defaultValue={site.hoursLabel} placeholder="Lun – Dim · 10h – 19h30" className="field" /></label>
        <label className="block"><span className="label">Adresse complète (e-mails, calendrier, itinéraire)</span><input name="privateAddress" defaultValue={site.privateAddress} className="field" /></label>
        <label className="block"><span className="label">Accès (métro, étage…)</span><input name="accessInfo" defaultValue={site.accessInfo} className="field" /></label>
        <label className="block"><span className="label">Lien avis Google</span><input name="googleReviewUrl" defaultValue={site.googleReviewUrl} className="field" /></label>
        <label className="block sm:col-span-2"><span className="label">Titre « à propos »</span><input name="aboutTitle" defaultValue={site.aboutTitle} className="field" /></label>
        <label className="block sm:col-span-2"><span className="label">Texte « à propos »</span><textarea name="aboutText" defaultValue={site.aboutText} className="field min-h-28" /></label>
        <MediaInput name="aboutImageUrl" label="Photo « à propos »" value={site.aboutImageUrl} accept="image/*" />
        <div className="sm:col-span-2"><Save /></div>
      </form>

      <form action={saveRules} className="card space-y-4 p-6">
        <h2 className="font-display text-2xl">Règles du salon</h2>
        <p className="text-sm text-soft">Affichées sur « Infos & règles ». Bloc vide = supprimé. {"{acompte}"} affiche l&apos;acompte réglé dans Planning.</p>
        {[...booking.rules, { title: "", text: "" }].map((r, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[200px_1fr]">
            <input name="ruleTitle" defaultValue={r.title} placeholder="Titre" className="field" />
            <textarea name="ruleText" defaultValue={r.text} placeholder="Texte" className="field min-h-16" />
          </div>
        ))}
        <Save />
      </form>

      <form action={saveFaq} className="card space-y-4 p-6">
        <h2 className="font-display text-2xl">Questions fréquentes</h2>
        <p className="text-sm text-soft">Affichées sur « Prestations & tarifs ». Bloc vide = supprimé. {"{acompte}"} affiche l&apos;acompte réglé dans Planning.</p>
        {[...faq.items, { q: "", a: "" }].map((x, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[240px_1fr]">
            <input name="faqQ" defaultValue={x.q} placeholder="Question" className="field" />
            <textarea name="faqA" defaultValue={x.a} placeholder="Réponse" className="field min-h-16" />
          </div>
        ))}
        <Save />
      </form>
    </div>
  );
}
