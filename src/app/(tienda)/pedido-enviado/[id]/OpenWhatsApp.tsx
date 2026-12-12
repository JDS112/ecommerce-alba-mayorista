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
    <a href={url} className="flex w-full items-center justify-center rounded-sm bg-ok px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90">
      Enviar pedido por WhatsApp
    </a>
  );
}
