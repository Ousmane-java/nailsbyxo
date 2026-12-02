import type { Metadata } from "next";
import { Cormorant_Garamond, Jost, Pinyon_Script } from "next/font/google";
import "./globals.css";
import { headers } from "next/headers";
import { getLang } from "@/lib/i18n-server";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});
const pinyon = Pinyon_Script({ variable: "--font-pinyon", subsets: ["latin"], weight: "400" });
const jost = Jost({ variable: "--font-jost", subsets: ["latin"], weight: ["300", "400", "500"] });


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
  // Rideau d'intro : décidé par le proxy (1re ouverture de l'accueil dans la visite)
  const intro = (await headers()).get("x-intro") === "1";
  return (
    <html lang={lang} data-intro={intro ? "1" : undefined} suppressHydrationWarning className={`${cormorant.variable} ${pinyon.variable} ${jost.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
