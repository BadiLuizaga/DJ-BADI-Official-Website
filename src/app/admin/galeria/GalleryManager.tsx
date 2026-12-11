"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { confirmPublish, shrinkForUpload } from "../_components/publish";

type Item = {
  id: string;
  src: string;
  alt: string;
  title: string;
  category: "performances" | "events";
  location: string;
  width: number;
  height: number;
  hidden?: boolean;
};

const CATEGORY_LABELS = { performances: "Presentaciones", events: "Eventos" } as const;
const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

type Message = { kind: "ok" | "error"; text: string; details?: string[] } | null;

async function readError(res: Response): Promise<Message> {
  try {
    const json = (await res.json()) as { error?: string; errors?: string[] };
    return { kind: "error", text: json.error ?? "No se pudo completar la acción.", details: json.errors };
  } catch {
    return { kind: "error", text: `Error ${res.status}` };
  }
}

export default function GalleryManager() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [uploadCategory, setUploadCategory] = useState<Item["category"]>("performances");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/data/galeria", { cache: "no-store" });
    if (!res.ok) return setMessage(await readError(res));
    const json = (await res.json()) as { data: { items: Item[] } };
    setItems(json.data.items);
    setDirty(false);
  }, []);

  useEffect(() => {
    // La carga inicial va después del primer render para no actualizar estado en el efecto
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const edit = (id: string, patch: Partial<Item>) => {
    setItems((prev) => prev && prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    setDirty(true);
    setMessage(null);
  };

  const move = (index: number, delta: number) => {
    setItems((prev) => {
      if (!prev) return prev;
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setDirty(true);
    setMessage(null);
  };

  const save = async () => {
    if (!items) return;
    if (!confirmPublish()) return;
    setBusy(true);
    const res = await fetch("/api/admin/data/galeria", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    if (res.ok) {
      setDirty(false);
      setMessage({ kind: "ok", text: "Cambios guardados." });
    } else setMessage(await readError(res));
    setBusy(false);
  };

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!confirmPublish()) {
      if (uploadRef.current) uploadRef.current.value = "";
      return;
    }
    setBusy(true);
    setMessage(null);
    let done = 0;
    for (const file of Array.from(files)) {
      if (!ACCEPTED.includes(file.type) || file.size > MAX_BYTES) {
        setMessage({ kind: "error", text: `"${file.name}": usa JPG, PNG o WebP de hasta 25 MB.` });
        break;
      }
      const form = new FormData();
      form.set("file", await shrinkForUpload(file));
      form.set("category", uploadCategory);
      const res = await fetch("/api/admin/gallery", { method: "POST", body: form });
      if (!res.ok) {
        const error = await readError(res);
        setMessage(error && { ...error, text: `"${file.name}": ${error.text}` });
        break;
      }
      done++;
    }
    if (uploadRef.current) uploadRef.current.value = "";
    await load();
    if (done > 0) {
      setMessage((prev) =>
        prev?.kind === "error" ? prev : { kind: "ok", text: `${done} foto(s) subida(s). Edita su título y lugar si hace falta.` }
      );
    }
    setBusy(false);
  };

  const replace = async (file: File | undefined) => {
    const id = replaceTarget.current;
    if (!file || !id) return;
    if (!confirmPublish()) {
      if (replaceRef.current) replaceRef.current.value = "";
      return;
    }
    if (!ACCEPTED.includes(file.type) || file.size > MAX_BYTES) {
      return setMessage({ kind: "error", text: "Usa una imagen JPG, PNG o WebP de hasta 25 MB." });
    }
    setBusy(true);
    const form = new FormData();
    form.set("file", await shrinkForUpload(file));
    const res = await fetch(`/api/admin/gallery/${id}/image`, { method: "POST", body: form });
    if (res.ok) {
      await load();
      setMessage({ kind: "ok", text: "Imagen reemplazada." });
    } else setMessage(await readError(res));
    if (replaceRef.current) replaceRef.current.value = "";
    setBusy(false);
  };

  const remove = async (id: string) => {
    if (!confirmPublish()) return;
    setBusy(true);
    setConfirmDelete(null);
    const res = await fetch(`/api/admin/gallery/${id}`, { method: "DELETE" });
    if (res.ok) {
      await load();
      setMessage({ kind: "ok", text: "Foto eliminada." });
    } else setMessage(await readError(res));
    setBusy(false);
  };

  if (!items) return <p className="admin-note">{message?.text ?? "Cargando…"}</p>;

  return (
    <>
      <section className="admin-toolbar" aria-label="Subir fotos">
        <label>
          Categoría de las fotos nuevas
          <select
            value={uploadCategory}
            disabled={busy || dirty}
            onChange={(e) => setUploadCategory(e.target.value as Item["category"])}
          >
            <option value="performances">Presentaciones</option>
            <option value="events">Eventos</option>
          </select>
        </label>
        <button type="button" className="admin-btn primary" disabled={busy || dirty} onClick={() => uploadRef.current?.click()}>
          + Subir fotos
        </button>
        <input ref={uploadRef} type="file" multiple accept={ACCEPTED.join(",")} hidden onChange={(e) => void upload(e.target.files)} />
        <input ref={replaceRef} type="file" accept={ACCEPTED.join(",")} hidden onChange={(e) => void replace(e.target.files?.[0])} />
        <span className="admin-spacer" />
        <button type="button" className="admin-btn primary" disabled={busy || !dirty} onClick={() => void save()}>
          Guardar cambios
        </button>
      </section>

      {dirty && <p className="admin-hint">Tienes cambios sin guardar. Guárdalos antes de subir, reemplazar o eliminar fotos.</p>}
      {message && (
        <div className={`admin-message ${message.kind}`} role="status">
          <p>{message.text}</p>
          {message.details && (
            <ul>
              {message.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ol className="admin-photos">
        {items.map((item, index) => (
          <li key={item.id} className={item.hidden ? "admin-photo is-hidden" : "admin-photo"}>
            {/* Vista previa local del panel: no necesita optimización de next/image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={encodeURI(item.src)} alt={item.alt} width={96} height={96} loading="lazy" />
            <div className="admin-photo-fields">
              <label>
                Título
                <input value={item.title} onChange={(e) => edit(item.id, { title: e.target.value })} />
              </label>
              <label>
                Lugar / descripción corta
                <input value={item.location} onChange={(e) => edit(item.id, { location: e.target.value })} />
              </label>
              <label className="wide">
                Texto alternativo (para accesibilidad)
                <input value={item.alt} onChange={(e) => edit(item.id, { alt: e.target.value })} />
              </label>
              <label>
                Categoría
                <select value={item.category} onChange={(e) => edit(item.id, { category: e.target.value as Item["category"] })}>
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={!item.hidden} onChange={(e) => edit(item.id, { hidden: e.target.checked ? undefined : true })} />
                Visible en la página
              </label>
              <small>
                {item.width}×{item.height} · {item.src}
              </small>
            </div>
            <div className="admin-photo-actions">
              <button type="button" className="admin-btn" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="Subir posición">
                ↑
              </button>
              <button type="button" className="admin-btn" disabled={busy || index === items.length - 1} onClick={() => move(index, 1)} aria-label="Bajar posición">
                ↓
              </button>
              <button
                type="button"
                className="admin-btn"
                disabled={busy || dirty}
                onClick={() => {
                  replaceTarget.current = item.id;
                  replaceRef.current?.click();
                }}
              >
                Reemplazar imagen
              </button>
              {confirmDelete === item.id ? (
                <>
                  <button type="button" className="admin-btn danger" disabled={busy} onClick={() => void remove(item.id)}>
                    Sí, eliminar
                  </button>
                  <button type="button" className="admin-btn" onClick={() => setConfirmDelete(null)}>
                    Cancelar
                  </button>
                </>
              ) : (
                <button type="button" className="admin-btn danger-outline" disabled={busy || dirty} onClick={() => setConfirmDelete(item.id)}>
                  Eliminar
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {items.length === 0 && <p className="admin-note">La galería está vacía. Sube la primera foto.</p>}
    </>
  );
}
