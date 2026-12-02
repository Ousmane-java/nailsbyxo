import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/AdminShell";
import { SAMPLES } from "../../samples";

export default async function TemplatePreview({ params }: PageProps<"/admin/emails/apercu/[key]">) {
  const { key } = await params;
  const sample = SAMPLES[key];
  if (!sample) notFound();
  const mail = sample.render();
  return (
    <div className="max-w-3xl">
      <PageHead title={sample.label} sub={`Objet : ${mail.subject}`} actions={<Link href="/admin/emails" className="btn btn-ghost btn-sm">← E-mails</Link>} />
      <iframe title="Aperçu" srcDoc={mail.html} className="h-[900px] w-full rounded-3xl border border-line bg-white" />
    </div>
  );
}
