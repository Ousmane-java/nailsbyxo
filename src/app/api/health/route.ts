import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Diagnostic du site en ligne (protégé par CRON_SECRET) : la base répond-elle, les variables sont-elles reçues ?
// Ne renvoie JAMAIS de valeur secrète : seulement présent / absent et le format.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Non autorisé" }, { status: 401 });

  const hide = (s: string) => s.replace(/postgres(ql)?:\/\/[^\s"']+/g, "postgresql://***").replace(/(sk|pk|sb_secret|whsec)_[\w-]+/g, "$1_***");
  const shape = (name: string) => {
    const v = process.env[name];
    if (!v) return "absente";
    if (/^["']|["']$/.test(v)) return "présente MAIS entourée de guillemets";
    if (name.endsWith("_URL") && !/^(postgres(ql)?|https?):\/\//.test(v)) return "présente MAIS format inattendu";
    return "ok";
  };
  const env = Object.fromEntries(
    ["DATABASE_URL", "DIRECT_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "SITE_URL", "SESSION_SECRET", "CRON_SECRET", "RESEND_API_KEY"].map((k) => [k, shape(k)]),
  );

  let database = "ok";
  try {
    await db.$queryRawUnsafe("select 1");
    await db.setting.count();
  } catch (e) {
    database = hide(e instanceof Error ? e.message : String(e)).slice(0, 600);
  }
  return Response.json({ database, env, region: process.env.VERCEL_REGION ?? "local" });
}
