import { PageHead } from "@/components/admin/AdminShell";
import { getSetting } from "@/lib/settings";
import AnnouncementsEditor from "./AnnouncementsEditor";

export default async function AnnoncesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { items } = await getSetting("announcements");
  const code = typeof sp.code === "string" ? sp.code : "";
  return (
    <div className="max-w-4xl">
      <PageHead
        title="Annonces"
        sub="Un message en bandeau en haut du site, ou en pop-up à l'arrivée. Tu choisis le texte, le lien, les couleurs et les dates."
      />
      {code && (
        <p className="mb-6 rounded-2xl bg-cream px-5 py-3 text-sm text-bordeaux">
          ✓ L&apos;annonce du code <strong>{code}</strong> est en ligne (la première ci-dessous). Le code est écrit dans l&apos;annonce : la cliente le saisit au moment de payer. Tu peux changer le texte, les couleurs ou passer en pop-up, puis « Enregistrer et publier ».
        </p>
      )}
      <AnnouncementsEditor initial={items} />
    </div>
  );
}
