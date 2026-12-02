import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/time";

export default async function EmailView({ params }: PageProps<"/admin/emails/[id]">) {
  const { id } = await params;
  const e = await db.emailLog.findUnique({ where: { id } });
  if (!e) notFound();
  return (
    <div className="max-w-3xl">
      <PageHead
        title={e.subject}
        sub={`À ${e.to} · ${fmtDateTime(e.createdAt)} · ${e.status === "PREVIEW" ? "aperçu (non envoyé)" : e.status}`}
        actions={<Link href="/admin/emails" className="btn btn-ghost btn-sm">← E-mails</Link>}
      />
      {e.error && <p className="mb-4 rounded-2xl bg-blush p-4 text-sm text-bordeaux">{e.error}</p>}
      <iframe title="E-mail" srcDoc={e.html} className="h-[900px] w-full rounded-3xl border border-line bg-white" />
    </div>
  );
}
