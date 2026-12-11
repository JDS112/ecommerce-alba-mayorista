import { requireAdmin } from "@/lib/auth";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Configuración" };

export default async function ConfiguracionPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-[28px] font-bold tracking-tight">Configuración</h1>
      <SettingsForm settings={s} />
    </div>
  );
}
