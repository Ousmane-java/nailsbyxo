import AdminShell from "@/components/admin/AdminShell";
import { ConfirmHost } from "@/components/ConfirmDialog";
import { requireAdmin } from "@/lib/session";
import { adminLogout } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <AdminShell
      logout={
        <form action={adminLogout}>
          <button className="text-xs text-soft underline">Se déconnecter</button>
        </form>
      }
    >
      {children}
      <ConfirmHost />
    </AdminShell>
  );
}
