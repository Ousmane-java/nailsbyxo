import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import MotionRoot from "@/components/motion/MotionRoot";
import Intro from "@/components/motion/Intro";
import { getLang } from "@/lib/i18n-server";
import { LangProvider } from "@/lib/useLang";
import { getSetting } from "@/lib/settings";
import { getClient } from "@/lib/session";
import { todayParis } from "@/lib/time";
import { AnnouncementBar, AnnouncementPopup } from "@/components/site/Announcements";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [site, client, ann, lang] = await Promise.all([getSetting("site"), getClient(), getSetting("announcements"), getLang()]);
  const today = todayParis();
  const live = ann.items.filter((a) => a.active && a.text && (!a.startDate || a.startDate <= today) && (!a.endDate || a.endDate >= today));
  return (
    <LangProvider lang={lang}>
      <Intro />
      <MotionRoot />
      <Header loggedIn={!!client} bar={<AnnouncementBar items={live.filter((a) => a.style === "bar")} />} />
      <AnnouncementPopup items={live.filter((a) => a.style === "popup")} />
      <main className="flex-1">{children}</main>
      <Footer site={site} />
    </LangProvider>
  );
}
