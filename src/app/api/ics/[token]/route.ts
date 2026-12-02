import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Fichier calendrier (.ics) pour ajouter le rendez-vous à son agenda.
export async function GET(_req: Request, ctx: RouteContext<"/api/ics/[token]">) {
  const { token } = await ctx.params;
  const b = await db.booking.findUnique({ where: { token }, include: { service: true, client: true } });
  if (!b || b.status !== "CONFIRMED") return new Response("Not found", { status: 404 });
  const site = await getSetting("site");
  const en = b.client.lang === "en";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nails by XO//FR",
    "BEGIN:VEVENT",
    `UID:${b.id}@nailsbyxo`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(b.startsAt)}`,
    `DTEND:${stamp(b.endsAt)}`,
    `SUMMARY:Nails by XO · ${en && b.service.nameEn ? b.service.nameEn : b.service.name}`,
    `LOCATION:${(site.privateAddress || site.areaLabel).replace(/[,;]/g, " ")}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    en ? "DESCRIPTION:Nails by XO appointment" : "DESCRIPTION:Rendez-vous Nails by XO",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return new Response(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="nailsbyxo.ics"' },
  });
}
