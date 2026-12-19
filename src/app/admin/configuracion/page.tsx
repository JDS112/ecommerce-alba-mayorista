import { requireAdmin } from "@/lib/auth";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { getBranches } from "@/lib/branches";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SettingsForm } from "./SettingsForm";
import { Branches } from "./Branches";
import { PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Configuración" };

export default async function ConfiguracionPage() {
  await requireAdmin();
  const [s, branches, { data: stock }] = await Promise.all([getSettings(), getBranches(), supabaseAdmin().from("branch_stock").select("branch_id, stock").gt("stock", 0)]);
  const units = new Map<string, number>();
  for (const r of stock ?? []) units.set(r.branch_id, (units.get(r.branch_id) ?? 0) + r.stock);
  return (
    <div className="max-w-5xl">
      <PageHeader title="Configuración" sub="Datos de la tienda, horario del local y sucursales." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
      <SettingsForm settings={s} />
      <Branches branches={branches.map((b) => ({ ...b, units: units.get(b.id) ?? 0 }))} />
      </div>
    </div>
  );
}
