"use client";

import { useCallback, useEffect, useState } from "react";

import { confirmPublish, shrinkForUpload } from "../_components/publish";

type Version = { id: string; preview: string };
type Slot = { slot: string; label: string; hint: string; preview: string | null; versions: Version[] };
type Message = { kind: "ok" | "error"; text: string } | null;

export default function ImagesManager() {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/images", { cache: "no-store" });
    if (!res.ok) return setMessage({ kind: "error", text: "No se pudieron cargar las imágenes." });
    setSlots(((await res.json()) as { slots: Slot[] }).slots);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const upload = async (slot: string, file: File) => {
    if (!confirmPublish()) return;
    setBusy(slot);
    setMessage(null);
    const form = new FormData();
    form.append("file", await shrinkForUpload(file));
    const res = await fetch(`/api/admin/images/${slot}`, { method: "POST", body: form });
    if (res.ok) {
      await load();
      setMessage({ kind: "ok", text: "Imagen reemplazada. Se actualizaron las versiones y los estilos." });
    } else {
      let text = `Error ${res.status}`;
      try {
        text = ((await res.json()) as { error?: string }).error ?? text;
      } catch {}
      setMessage({ kind: "error", text });
    }
    setBusy(null);
  };

  const restore = async (slot: string, id: string) => {
    if (!confirmPublish()) return;
    setBusy(slot);
    setMessage(null);
    const res = await fetch(`/api/admin/images/${slot}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restore: id }),
    }).catch(() => null);
    if (res?.ok) {
      await load();
      setMessage({ kind: "ok", text: "Versión anterior restaurada." });
    } else {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setMessage({ kind: "error", text: body?.error ?? "No se pudo restaurar." });
    }
    setBusy(null);
  };

  if (!slots) return <p className="admin-note">{message?.text ?? "Cargando…"}</p>;

  return (
    <>
      {message && (
        <div className={`admin-message ${message.kind}`} role="status">
          <p>{message.text}</p>
        </div>
      )}
      <div className="admin-slots">
        {slots.map((s) => (
          <section key={s.slot} className="admin-card">
            <h2>{s.label}</h2>
            <small>{s.hint}</small>
            {s.preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.preview} alt={s.label} className="admin-slot-preview" />
            )}
            <label className="admin-btn primary admin-file">
              {busy === s.slot ? "Procesando…" : "Cambiar imagen"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                disabled={busy !== null}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void upload(s.slot, f);
                }}
              />
            </label>
            {s.versions.length > 0 && (
              <details className="admin-table-view">
                <summary>Versiones anteriores ({s.versions.length})</summary>
                <ul className="admin-versions">
                  {s.versions.map((v) => (
                    <li key={v.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={v.preview} alt={v.id === "original" ? "Imagen original" : "Versión anterior"} loading="lazy" />
                      <button
                        type="button"
                        className="admin-btn"
                        disabled={busy !== null}
                        onClick={() => void restore(s.slot, v.id)}
                      >
                        {v.id === "original" ? "Usar original" : "Usar esta"}
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
