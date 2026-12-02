import BookingFlow from "./BookingFlow";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { getClient } from "@/lib/session";
import { giftActive, giftPhrase, rewardLabel } from "@/lib/booking-rules";
import { getLang } from "@/lib/i18n-server";
import { pickEn, tr } from "@/lib/i18n";
import { getServiceMedia } from "@/lib/gallery";

export async function generateMetadata() {
  return { title: tr(await getLang())("Réserver", "Book") };
}

export default async function ReserverPage({ searchParams }: PageProps<"/reserver">) {
  const sp = await searchParams;
  const [categories, booking, loyalty, client, lang] = await Promise.all([
    db.category.findMany({
      orderBy: { position: "asc" },
      include: {
        services: {
          where: { active: true },
          orderBy: { position: "asc" },
          include: { options: { where: { active: true } } },
        },
      },
    }),
    getSetting("booking"),
    getSetting("loyalty"),
    getClient(),
    getLang(),
  ]);
  const media = await getServiceMedia(lang, 12);
  const rewards = client
    ? await db.reward.findMany({ where: { clientId: client.id, usedAt: null, validUntil: { gte: new Date() } } })
    : [];

  return (
    <div className="min-h-screen pb-24 pt-28 sm:pt-36">
      <BookingFlow
        categories={categories
          .filter((c) => c.services.length)
          .map((c) => ({
            id: c.id,
            name: pickEn(lang, c.name, c.nameEn),
            services: c.services.map((s) => ({
              id: s.id,
              name: pickEn(lang, s.name, s.nameEn),
              description: pickEn(lang, s.description, s.descriptionEn),
              priceCents: s.priceCents,
              durationMin: s.durationMin,
              imageUrl: s.imageUrl,
              options: s.options.map((o) => ({ id: o.id, name: pickEn(lang, o.name, o.nameEn), priceCents: o.priceCents, extraMinutes: o.extraMinutes })),
            })),
          }))}
        settings={{
          allowDeposit: booking.allowDeposit,
          allowFull: booking.allowFull,
          depositType: booking.depositType,
          depositPercent: booking.depositPercent,
          depositCents: booking.depositCents,
          welcomeText: giftActive(loyalty.welcome) ? giftPhrase(loyalty.welcome, lang) : "",
        }}
        client={
          client && {
            firstName: client.firstName,
            lastName: client.lastName,
            email: client.email,
            phone: client.phone,
            instagram: client.instagram,
            marketingOptIn: client.marketingOptIn,
          }
        }
        rewards={rewards.map((r) => ({
          label: rewardLabel(r, lang),
          amountCents: r.amountCents,
          percent: r.percent,
          capCents: r.capCents,
          validFrom: r.validFrom.toISOString(),
          validUntil: r.validUntil.toISOString(),
        }))}
        initialServiceId={typeof sp.prestation === "string" ? sp.prestation : undefined}
        initialDate={typeof sp.date === "string" ? sp.date : undefined}
        media={media}
        initialCode={typeof sp.code === "string" ? sp.code.slice(0, 40) : undefined}
      />
    </div>
  );
}
