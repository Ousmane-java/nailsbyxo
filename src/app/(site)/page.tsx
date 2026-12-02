import Link from "next/link";
import Hero from "@/components/site/Hero";
import Manifesto from "@/components/site/Manifesto";
import SectionTitle from "@/components/site/SectionTitle";
import Cherry from "@/components/site/Cherry";
import Magnetic from "@/components/motion/Magnetic";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { euros } from "@/lib/money";
import { giftActive, giftPhrase } from "@/lib/booking-rules";
import { getLang } from "@/lib/i18n-server";
import { lp, pickEn, tr } from "@/lib/i18n";
import { getFeatured } from "@/lib/gallery";
import { getCategoryPhotos } from "@/lib/categories";
import GalleryGrid from "@/components/site/GalleryGrid";

export default async function Home() {
  const lang = await getLang();
  // Tout part en même temps : réglages, prestations et réalisations de l'accueil
  const [hero, site, loyalty, categories, featured] = await Promise.all([
    getSetting("hero"),
    getSetting("site"),
    getSetting("loyalty"),
    db.category.findMany({
      orderBy: { position: "asc" },
      include: { services: { where: { active: true }, orderBy: { position: "asc" } } },
    }),
    getFeatured(lang, 9),
  ]);
  const cats = categories.filter((c) => c.services.length);
  // Cartes en photo seulement si CHAQUE catégorie en a une (sinon toutes en texte : jamais de mélange)
  const catPhotos = await getCategoryPhotos(cats.map((c) => c.id));
  const withPhotos = cats.length > 0 && cats.every((c) => catPhotos[c.id]);
  const gridCols = cats.length === 4 ? "lg:grid-cols-4" : cats.length % 3 === 0 || cats.length > 4 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  const t = tr(lang);
  const l = (p: string) => lp(lang, p);
  const area = pickEn(lang, site.areaLabel, site.areaLabelEn);
  const facts = t(["Méthode gel", "Formée 2x en France", "Nail art sur mesure", "Hygiène irréprochable"], ["Gel method", "Trained twice in France", "Bespoke nail art", "Spotless hygiene"]);

  return (
    <>
      <Hero hero={hero} />

      <Manifesto facts={[facts[0], facts[1], area]} />

      {/* À propos */}
      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 py-24 sm:px-8 md:grid-cols-2 md:py-36">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] bg-nude" data-reveal="scale">
          {site.aboutImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img data-parallax="8" src={site.aboutImageUrl} alt={t("Pose réalisée par Nails by XO", "Nail set by Nails by XO")} className="absolute inset-0 h-[115%] w-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_30%_30%,#f3dcd6,#e9cbc3_55%,#d9a9a0)]">
              <div data-parallax="10" className="font-signature text-7xl text-bordeaux sm:text-8xl">Nailsbyxo</div>
              <div className="eyebrow mt-4 text-bordeaux/70">Nail artist</div>
            </div>
          )}
          <div className="absolute bottom-5 left-5 rounded-full bg-ivory/90 px-4 py-2 text-xs tracking-[0.2em] uppercase text-bordeaux backdrop-blur">
            {area}
          </div>
        </div>
        <div>
          <SectionTitle eyebrow={t("La nail artist", "The nail artist")} title={pickEn(lang, site.aboutTitle, site.aboutTitleEn)} />
          <p data-reveal="up" data-delay="0.1" className="mt-8 font-display text-2xl leading-relaxed text-ink/80">
            {pickEn(lang, site.aboutText, site.aboutTextEn)}
          </p>
          <ul data-reveal="up" data-delay="0.2" className="mt-10 grid grid-cols-2 gap-4 text-sm">
            {facts.map((f) => (
              <li key={f} className="flex items-center gap-3 rounded-2xl border border-line bg-ivory px-4 py-3">
                <span className="h-1.5 w-1.5 rounded-full bg-cherry" /> {f}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Prestations */}
      <section className="grain relative bg-ivory py-24 md:py-36">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
            <SectionTitle eyebrow={t("Prestations", "Services")} title={t("Tes envies,", "Your wishes,")} script={t("sublimées", "made real")} />
            <Link data-reveal="fade" href={l("/prestations")} className="btn btn-ghost">{t("Tous les tarifs", "All prices")}</Link>
          </div>
          <div className={`mt-16 grid gap-5 sm:grid-cols-2 ${gridCols}`}>
            {cats.map((c, i) => {
              const min = Math.min(...c.services.map((s) => s.priceCents));
              const photo = withPhotos ? catPhotos[c.id] : null;
              return (
                <Link
                  key={c.id}
                  href={l(`/prestations#${c.id}`)}
                  data-reveal="up"
                  data-delay={String(i * 0.08)}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-[2rem] border p-7 transition-colors duration-500 hover:border-bordeaux ${photo ? "min-h-[420px] border-transparent bg-ink" : "min-h-[320px] border-line bg-cream"}`}
                >
                  {photo ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-1000 ease-out group-hover:scale-110" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
                      <div className="absolute inset-0 translate-y-full bg-bordeaux/85 transition-transform duration-700 ease-[cubic-bezier(.7,0,.2,1)] group-hover:translate-y-0" />
                    </>
                  ) : (
                    <div className="absolute inset-0 translate-y-full bg-bordeaux transition-transform duration-700 ease-[cubic-bezier(.7,0,.2,1)] group-hover:translate-y-0" />
                  )}
                  {/* Texte : nom en haut sous le numéro (design d'origine). Photo : nom en bas, sur le dégradé. */}
                  <div className="relative">
                    <div className={`font-display text-6xl transition-colors duration-500 ${photo ? "text-ivory/60 group-hover:text-blush/60" : "text-bordeaux/25 group-hover:text-blush/40"}`}>0{i + 1}</div>
                    {!photo && (
                      <>
                        <h3 className="mt-6 font-display text-3xl text-ink transition-colors duration-500 group-hover:text-ivory">{pickEn(lang, c.name, c.nameEn)}</h3>
                        <p className="mt-3 text-sm text-soft transition-colors duration-500 group-hover:text-ivory/70">
                          {c.services.slice(0, 3).map((s) => pickEn(lang, s.name, s.nameEn)).join(" · ")}
                        </p>
                      </>
                    )}
                  </div>
                  <div className="relative">
                    {photo && (
                      <>
                        <h3 className="font-display text-3xl text-ivory">{pickEn(lang, c.name, c.nameEn)}</h3>
                        <p className="mt-3 text-sm text-ivory/80">{c.services.slice(0, 3).map((s) => pickEn(lang, s.name, s.nameEn)).join(" · ")}</p>
                      </>
                    )}
                    <div className={`flex items-end justify-between ${photo ? "mt-6" : ""}`}>
                      <span className={`text-sm transition-colors duration-500 ${photo ? "text-ivory/80" : "text-soft group-hover:text-ivory/70"}`}>
                        {t("dès", "from")}{" "}
                        <span className={`font-display text-3xl transition-colors duration-500 ${photo ? "text-ivory" : "text-bordeaux group-hover:text-ivory"}`}>{euros(min, lang)}</span>
                      </span>
                      <span className={`flex h-11 w-11 items-center justify-center rounded-full border transition-all duration-500 group-hover:rotate-[-45deg] ${photo ? "border-ivory text-ivory" : "border-bordeaux text-bordeaux group-hover:border-ivory group-hover:text-ivory"}`}>→</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Comment réserver */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-8 md:py-36">
        <SectionTitle eyebrow={t("Réservation", "Booking")} title={t("Ta pose en", "Your set in")} script={t("4 étapes", "4 steps")} className="text-center" />
        <div className="mt-16 grid gap-px overflow-hidden rounded-[2rem] border border-line bg-line md:grid-cols-4">
          {t(
            [
              ["Choisis", "Ta prestation et tes options : strass, XL, nail art…"],
              ["Réserve", "Ton créneau en direct dans l'agenda, avec ton inspi."],
              ["Règle", "Un acompte ou la totalité, en ligne et en sécurité."],
              ["Confirme", "Un clic dans l'e-mail de rappel, et c'est parfait."],
            ],
            [
              ["Choose", "Your service and extras: rhinestones, XL, nail art…"],
              ["Book", "Your slot live in the calendar, with your inspo."],
              ["Pay", "A deposit or the full amount, securely online."],
              ["Confirm", "One click in the reminder e-mail, and you're all set."],
            ],
          ).map(([title, d], i) => (
            <div key={title} data-reveal="up" data-delay={String(i * 0.1)} className="bg-cream p-8">
              <div className="font-signature text-5xl text-cherry">{i + 1}.</div>
              <h3 className="mt-4 font-display text-3xl">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-soft">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Galerie */}
      <section id="galerie" className="scroll-mt-20 bg-ink py-24 text-ivory md:py-36">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
            <SectionTitle eyebrow={t("Galerie", "Gallery")} title="Client" script="cam" light />
            <a data-reveal="fade" href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" className="btn border border-ivory/40 text-ivory hover:bg-ivory hover:text-ink">
              @{site.instagram}
            </a>
          </div>
          {featured.items.length ? (
            <div className="mt-14">
              <GalleryGrid items={featured.items} dark />
              <div className="mt-12 flex justify-center">
                <Link href={l("/galerie")} className="btn border border-ivory/40 text-ivory hover:bg-ivory hover:text-ink">
                  {t("Voir toute la galerie", "See the full gallery")}
                  {featured.total > featured.items.length ? ` (${featured.total})` : ""} →
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} data-reveal="up" data-delay={String(i * 0.08)} className={`flex aspect-[3/4] items-center justify-center rounded-3xl bg-[linear-gradient(160deg,#7b0f1f,#2a1d1d)] ${i % 2 ? "md:translate-y-10" : ""}`}>
                  <Cherry className="floaty h-12 w-12 opacity-70" />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Espace XO / fidélité */}
      <section className="relative overflow-hidden bg-bordeaux py-24 text-ivory md:py-32">
        <Cherry className="floaty absolute -right-10 top-10 h-56 w-56 opacity-15" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-8 md:grid-cols-2 md:items-center">
          <SectionTitle eyebrow={t("Ton espace XO", "Your XO account")} title={t("Chaque visite", "Every visit")} script={t("te gâte", "spoils you")} light />
          <div>
            <ul className="space-y-4 font-display text-xl">
              {[
                loyalty.enabled &&
                  t(`Carte fidélité : ta ${loyalty.visitsForReward + 1}e pose à -${loyalty.rewardPercent} %`, `Loyalty card: ${loyalty.rewardPercent}% off your set no. ${loyalty.visitsForReward + 1}`),
                giftActive(loyalty.welcome) && t(`${giftPhrase(loyalty.welcome)} à la création de ton espace`, `${giftPhrase(loyalty.welcome, "en")} when you create your account`),
                loyalty.birthdayEnabled && t("Un cadeau pour ton anniversaire", "A gift for your birthday"),
                giftActive(loyalty.referral) && t(`Parrainage : ${giftPhrase(loyalty.referral)} pour toi et ta copine`, `Refer a friend: ${giftPhrase(loyalty.referral, "en")} for you both`),
                t("Accès en avant-première aux dispos", "Early access to new slots"),
              ]
                .filter(Boolean)
                .map((t, i) => (
                  <li key={i} data-reveal="left" data-delay={String(i * 0.08)} className="flex items-center gap-4 border-b border-ivory/15 pb-4">
                    <span className="text-blush">✦</span> {t}
                  </li>
                ))}
            </ul>
            <div data-reveal="fade" className="mt-10">
              <Link href={l("/compte#inscription")} className="btn bg-ivory text-bordeaux hover:bg-blush">{t("Créer mon espace", "Create my account")}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Appel final */}
      <section className="mx-auto max-w-5xl px-4 py-28 text-center sm:px-8 md:py-40">
        <div data-reveal="blur" className="font-signature text-6xl text-cherry sm:text-8xl">{t("Ready ?", "Ready?")}</div>
        <h2 data-reveal="up" className="mt-2 font-display text-5xl leading-none sm:text-8xl">{t("Réserve ta pose", "Book your set")}</h2>
        <p data-reveal="up" data-delay="0.1" className="mx-auto mt-6 max-w-md text-soft">
          {t(
            "Les créneaux partent vite. Acompte ou paiement complet, c'est toi qui choisis.",
            "Slots go fast. Pay a deposit or the full amount, it's up to you.",
          )}
        </p>
        <div data-reveal="up" data-delay="0.2" className="mt-10">
          <Magnetic>
            <Link href={l("/reserver")} className="btn btn-primary px-10 py-5 text-base">{t("Je réserve", "Book now")} <span aria-hidden>→</span></Link>
          </Magnetic>
        </div>
      </section>
    </>
  );
}
