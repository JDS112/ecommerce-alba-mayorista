import type { Metadata } from "next";
import { RegisterForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegistroPage({ searchParams }: PageProps<"/registro">) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-6 py-6">
      <h1 className="text-2xl font-semibold">Crear cuenta</h1>
      <p className="text-sm text-neutral-600">Con tu cuenta ves el historial de tus pedidos y no tenés que cargar tus datos cada vez.</p>
      <RegisterForm next={safeNext(typeof sp.next === "string" ? sp.next : null)} />
    </div>
  );
}
