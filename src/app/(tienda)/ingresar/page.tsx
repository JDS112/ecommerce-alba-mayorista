import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Ingresar" };

export default async function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  return (
    <div className="mx-auto max-w-sm space-y-6 py-6">
      <h1 className="text-2xl font-semibold">Ingresar</h1>
      <LoginForm next={next} />
      <p className="text-center text-sm text-neutral-600">
        ¿No tenés cuenta? <Link href={`/registro?next=${encodeURIComponent(next)}`} className="underline">Registrate</Link>. No es obligatorio para comprar.
      </p>
    </div>
  );
}
