import Link from "next/link";
import { getLang } from "@/lib/i18n-server";

export const metadata = { title: "Page introuvable" };

export default async function NotFound() {
  const en = (await getLang()) === "en";
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bordeaux px-6 text-center text-ivory">
      <div className="font-signature text-6xl text-blush sm:text-7xl">Élite Beauté</div>
      <p className="mt-6 font-display text-3xl">{en ? "This page doesn't exist" : "Cette page n'existe pas"}</p>
      <p className="mt-2 text-sm text-ivory/70">{en ? "The link may be outdated." : "Le lien est peut-être ancien."}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={en ? "/en" : "/"} className="btn border border-ivory/60 text-ivory hover:bg-ivory hover:text-bordeaux">{en ? "Home" : "Accueil"}</Link>
        <Link href={en ? "/en/reserver" : "/reserver"} className="btn bg-ivory text-bordeaux hover:bg-blush">{en ? "Book" : "Réserver"}</Link>
      </div>
    </main>
  );
}
