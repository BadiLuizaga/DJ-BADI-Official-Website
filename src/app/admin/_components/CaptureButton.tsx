"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { confirmPublish } from "./publish";

export default function CaptureButton({ network }: { network: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const capture = async () => {
    if (!confirmPublish()) return;
    setBusy(true);
    setMessage(null);
    // El tipo de contenido es obligatorio para el control de la API
    const res = await fetch(`/api/admin/social/${network}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => null);
    if (res?.ok) {
      setMessage({ kind: "ok", text: "Captura de hoy guardada." });
      router.refresh();
    } else {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setMessage({ kind: "error", text: body?.error ?? "No se pudo guardar la captura." });
    }
    setBusy(false);
  };

  return (
    <>
      <button type="button" className="admin-btn primary" disabled={busy} onClick={() => void capture()}>
        {busy ? "Guardando…" : "Guardar captura de hoy"}
      </button>
      {message && (
        <p className={`admin-message ${message.kind}`} role="status">
          {message.text}
        </p>
      )}
    </>
  );
}
