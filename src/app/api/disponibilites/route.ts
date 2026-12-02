import { db } from "@/lib/db";
import { bookingHorizon, getAvailability } from "@/lib/slots";

export const dynamic = "force-dynamic";

// GET /api/disponibilites?service=ID&options=a,b
export async function GET(req: Request) {
  const url = new URL(req.url);
  const service = await db.service.findUnique({
    where: { id: url.searchParams.get("service") ?? "" },
    include: { options: true },
  });
  if (!service || !service.active) return Response.json({ error: "Prestation introuvable" }, { status: 404 });
  const optionIds = (url.searchParams.get("options") ?? "").split(",").filter(Boolean);
  const duration =
    service.durationMin +
    service.options.filter((o) => o.active && optionIds.includes(o.id)).reduce((s, o) => s + o.extraMinutes, 0);

  const horizon = await bookingHorizon();
  const { days, extra } = await getAvailability(duration, horizon.from, horizon.to);
  return Response.json({ from: horizon.from, to: horizon.to, duration, days, extra });
}
