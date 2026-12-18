import Link from "next/link";
import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/AuthForms";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Nueva contraseña" };

// Reached from the reset email through /auth/callback, which opens the session.
export default async function NuevaClavePage() {
  const user = await getUser();
  return (
    <div className="mx-auto max-w-sm space-y-6 py-6">
      <h1 className="text-2xl font-semibold">Elegí tu contraseña nueva</h1>
      {user ? (
        <NewPasswordForm />
      ) : (
        <p className="rounded-sm bg-error-suave p-3 text-sm text-error">
          El link venció, ya se usó o se abrió en otro dispositivo. <Link href="/recuperar" className="underline">Pedí uno nuevo</Link>.
        </p>
      )}
    </div>
  );
}
