import Link from "next/link";
import type { Metadata } from "next";
import { ResetRequestForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecuperarPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6 py-6">
      <h1 className="text-2xl font-semibold">Recuperar contraseña</h1>
      <p className="text-sm text-tinta-2">Escribí el email con el que te registraste y te mandamos un link para elegir una contraseña nueva.</p>
      <ResetRequestForm />
      <p className="text-center text-sm text-tinta-2">
        <Link href="/ingresar" className="underline">Volver a ingresar</Link>
      </p>
    </div>
  );
}
