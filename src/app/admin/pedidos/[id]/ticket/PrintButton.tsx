"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import { primaryButton } from "@/components/admin/ui";

/** Prints the page; with `auto` it opens the print dialog once on arrival (straight from Cobrar). */
export function PrintButton({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 300); // let the logo paint first
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button type="button" onClick={() => window.print()} className={primaryButton}>
      <Printer size={16} aria-hidden /> Imprimir
    </button>
  );
}
