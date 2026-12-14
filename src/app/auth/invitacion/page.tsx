"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { inputClass } from "@/components/admin/ui";

type Step = "checking" | "ready" | "invalid";

/**
 * Landing page of the staff invitation email. Supabase sends invites with the session in the URL
 * fragment (#access_token=…), which never reaches the server, so this page reads it and sets the session.
 */
export default function InvitacionPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("checking");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    // Drop the tokens from the address bar and history right away.
    window.history.replaceState(null, "", window.location.pathname);
    const supabase = createBrowserSupabase();
    (access_token && refresh_token ? supabase.auth.setSession({ access_token, refresh_token }) : supabase.auth.getSession()).then(({ data }) =>
      setStep(data.session ? "ready" : "invalid"),
    );
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("La contraseña tiene que tener al menos 8 caracteres.");
    if (password !== repeat) return setError("Las dos contraseñas no coinciden.");
    setSaving(true);
    const { error: err } = await createBrowserSupabase().auth.updateUser({ password });
    setSaving(false);
    if (err) return setError("No se pudo guardar la contraseña. Probá con otra o pedí una nueva invitación.");
    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className="panel flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6">
        <Image src="/brand/alba-logotipo.svg" alt="Alba" width={120} height={48} className="h-12 w-auto" priority />
        {step === "checking" && <LoaderCircle size={22} aria-label="Verificando la invitación" className="mx-auto my-10 animate-spin text-tinta-2" />}
        {step === "invalid" && (
          <div className="mt-6 space-y-3">
            <h1 className="text-2xl">La invitación venció</h1>
            <p className="text-sm text-tinta-2">El link ya se usó o pasó demasiado tiempo. Pedile a la dueña que te reenvíe la invitación desde Empleados.</p>
          </div>
        )}
        {step === "ready" && (
          <form onSubmit={save} className="mt-6 space-y-4">
            <div>
              <h1 className="text-2xl">Creá tu contraseña</h1>
              <p className="mt-1 text-sm text-tinta-2">La vas a usar para entrar al panel de Alba.</p>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Contraseña</span>
              <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Repetila</span>
              <input type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} className={inputClass} />
            </label>
            {error && (
              <p role="alert" className="rounded-md bg-error-suave p-3 text-sm text-error">
                {error}
              </p>
            )}
            <button disabled={saving} className="flex h-11 w-full items-center justify-center rounded-md bg-noche text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-apagado">
              {saving ? "Guardando…" : "Guardar y entrar"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
