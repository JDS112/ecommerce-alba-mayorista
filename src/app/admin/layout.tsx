import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Panel", template: "%s | Panel Alba" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const db = supabaseAdmin();
  // Everything in parallel: one round trip of waiting instead of four in a row.
  const settingsP = getSettings();
  const [{ user, role, name }, jar, settings, nuevos, bajos] = await Promise.all([
    requireStaff(),
    cookies(),
    settingsP,
    db.from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo"),
    settingsP.then((s) =>
      db
        .from("variants")
        .select("id, products!inner(active)", { count: "exact", head: true })
        .eq("products.active", true)
        .lte("stock", s.low_stock_threshold),
    ),
  ]);
  const collapsed = jar.get("admin-nav")?.value === "collapsed";
  const email = user.email ?? "";
  return (
    <div className="panel flex min-h-screen flex-col md:flex-row print:min-h-0 print:bg-white">
      <AdminNav
        storeName={settings.store_name}
        badges={{ pedidos: nuevos.count ?? 0, stock: bajos.count ?? 0 }}
        user={{ name, email, role }}
        initialCollapsed={collapsed}
      />
      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-8 print:p-0">{children}</main>
    </div>
  );
}
