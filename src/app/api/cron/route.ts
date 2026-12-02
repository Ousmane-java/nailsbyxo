import { runAutomations } from "@/lib/email/automations";

export const dynamic = "force-dynamic";

// Envois automatiques. À appeler toutes les heures (Vercel Cron) avec l'en-tête
// Authorization: Bearer <CRON_SECRET>.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Non autorisé" }, { status: 401 });
  }
  return Response.json({ ok: true, sent: await runAutomations() });
}
