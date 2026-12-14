"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

const send = (action: "renew" | "disconnect") =>
  fetch(`/api/admin/social/tiktok/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => null);

/**
 * Renueva el token al abrir la página. Se hace desde el navegador, una sola vez,
 * porque solo una ruta de la API puede guardar el token nuevo.
 */
export function TikTokRenew() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [renewed, setRenewed] = useState(false);
  const [pending, startTransition] = useTransition();
  const started = useRef(false);

  const renew = useCallback(async () => {
    const res = await send("renew");
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "No se pudo renovar la conexión.");
    }
    // Con un 409 el servidor ya olvidó el token: al recargar aparece «Conectar»
    if (res?.ok) setRenewed(true);
    if (res?.ok || res?.status === 409) startTransition(() => router.refresh());
  }, [router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const timer = setTimeout(() => void renew(), 0);
    return () => clearTimeout(timer);
  }, [renew]);

  // Si tras renovar y recargar esta tarjeta sigue aquí, TikTok no aceptó el token nuevo
  const stuck = renewed && !pending ? "TikTok sigue rechazando el acceso. Reintenta o desconecta la cuenta." : null;
  const problem = error ?? stuck;

  return (
    <section className="admin-card">
      <h2>Renovando la conexión con TikTok</h2>
      <p className="admin-summary" role="status">
        {problem ?? "Un momento…"}
      </p>
      {problem && (
        <button type="button" className="admin-btn" onClick={() => (setError(null), setRenewed(false), void renew())}>
          Reintentar
        </button>
      )}
    </section>
  );
}

export function TikTokDisconnect() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="admin-btn"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await send("disconnect");
        router.replace("/admin/tiktok");
        router.refresh();
        setBusy(false);
      }}
    >
      Desconectar
    </button>
  );
}
