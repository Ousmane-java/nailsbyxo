import type { Metadata } from "next";
import Script from "next/script";
import { Cormorant_Garamond, Jost, Pinyon_Script } from "next/font/google";
import "./globals.css";
import { getLang } from "@/lib/i18n-server";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});
const pinyon = Pinyon_Script({ variable: "--font-pinyon", subsets: ["latin"], weight: "400" });
const jost = Jost({ variable: "--font-jost", subsets: ["latin"], weight: ["300", "400", "500"] });

// "js" : les éléments [data-reveal] ne sont cachés que si le JS tourne.
// data-intro : le rideau d'intro ne s'affiche qu'une fois par visite, sur l'accueil.
const INIT_SCRIPT = `(function(){var d=document.documentElement;d.classList.add('js');try{if((location.pathname==='/'||location.pathname==='/en')&&!sessionStorage.getItem('xo-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.intro='1';sessionStorage.setItem('xo-intro','1')}}catch(e){}})()`;

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: { default: "Nails by XO · Nail artist Lyon 9", template: "%s · Nails by XO" },
    description: en
      ? "Nail artist in Lyon 9 (La Duchère). Gel sets, tips, French, baby boomer and nail art. Online booking and deposit."
      : "Nail artist à Lyon 9 (La Duchère). Poses gel, capsules, french, baby boomer et nail art. Réservation et acompte en ligne.",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html lang={lang} suppressHydrationWarning className={`${cormorant.variable} ${pinyon.variable} ${jost.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        {/* Script de démarrage (classe « js », rideau d'intro) : exécuté avant l'affichage, sans alerte de React */}
        <Script id="xo-init" strategy="beforeInteractive">
          {INIT_SCRIPT}
        </Script>
        {children}
      </body>
    </html>
  );
}
