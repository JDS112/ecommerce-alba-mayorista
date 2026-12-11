export const inputClass = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base";
export const primaryButton = "rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white disabled:bg-neutral-400";
export const secondaryButton = "rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm font-medium hover:bg-neutral-100 disabled:opacity-50";

export function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input className={inputClass} {...props} />
    </label>
  );
}

export function Feedback({ state }: { state: { error?: string; message?: string } | undefined }) {
  if (state?.error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{state.error}</p>;
  if (state?.message) return <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{state.message}</p>;
  return null;
}
