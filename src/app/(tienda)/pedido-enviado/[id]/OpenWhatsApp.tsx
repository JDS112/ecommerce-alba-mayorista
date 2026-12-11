"use client";

import { useEffect } from "react";

export function OpenWhatsApp({ url }: { url: string }) {
  useEffect(() => {
    // Try once automatically; the button stays as the reliable path (some browsers block it).
    const key = `wa-opened:${url}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    window.location.href = url;
  }, [url]);

  return (
    <a href={url} className="block rounded-full bg-emerald-600 py-3 text-sm font-medium text-white">
      Enviar pedido por WhatsApp
    </a>
  );
}
