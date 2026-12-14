import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Panel", template: "%s | Panel Alba" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role, name } = await requireStaff();
  const collapsed = (await cookies()).get("admin-nav")?.value === "collapsed";
  const email = user.email ?? "";
  const db = supabaseAdmin();
  const settings = await getSettings();
  const [nuevos, bajos] = await Promise.all([
    db.from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo"),
    db
      .from("variants")
      .select("id, products!inner(active)", { count: "exact", head: true })
      .eq("products.active", true)
      .lte("stock", settings.low_stock_threshold),
  ]);
  return (
    <div className="panel flex min-h-screen flex-col md:flex-row">
      <AdminNav
        storeName={settings.store_name}
        badges={{ pedidos: nuevos.count ?? 0, stock: bajos.count ?? 0 }}
        user={{ name, email, role }}
        initialCollapsed={collapsed}
      />
      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-8">{children}</main>
    </div>
  );
}
