"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Vuelve a consultar la API: la página se genera en cada petición. */
export default function RefreshButton() {
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  return (
    <button type="button" className="admin-btn" disabled={busy} onClick={() => startTransition(() => router.refresh())}>
      {busy ? "Actualizando…" : "Actualizar estadísticas"}
    </button>
  );
}
