"use client";

import { useCallback, useEffect, useState } from "react";

import { confirmPublish } from "../_components/publish";

type Track = {
  id: string;
  kind: "soundcloud" | "youtube";
  number: string;
  title: string;
  accent: string;
  subtitle: string;
  playerTitle: string;
  url: string;
  embed: string;
  poster: string;
  hidden?: boolean;
};

type Message = { kind: "ok" | "error"; text: string; details?: string[] } | null;

const PLATFORM = { soundcloud: "SoundCloud", youtube: "YouTube" } as const;

async function readError(res: Response): Promise<Message> {
  try {
    const json = (await res.json()) as { error?: string; errors?: string[] };
    return { kind: "error", text: json.error ?? "No se pudo completar la acción.", details: json.errors };
  } catch {
    return { kind: "error", text: `Error ${res.status}` };
  }
}

export default function MusicManager() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [link, setLink] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/data/musica", { cache: "no-store" });
    if (!res.ok) return setMessage(await readError(res));
    const json = (await res.json()) as { data: { tracks: Track[] } };
    setTracks(json.data.tracks);
    setDirty(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const edit = (id: string, patch: Partial<Track>) => {
    setTracks((prev) => prev && prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setDirty(true);
    setMessage(null);
  };

  const move = (index: number, delta: number) => {
    setTracks((prev) => {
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

  const remove = (id: string) => {
    setTracks((prev) => prev && prev.filter((t) => t.id !== id));
    setConfirmDelete(null);
    setDirty(true);
    setMessage(null);
  };

  const save = async () => {
    if (!tracks) return;
    if (!confirmPublish()) return;
    setBusy(true);
    // La numeración sigue el orden de la lista: 001, 002, 003...
    const numbered = tracks.map((t, i) => ({ ...t, number: String(i + 1).padStart(3, "0") }));
    const res = await fetch("/api/admin/data/musica", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tracks: numbered }),
    });
    if (res.ok) {
      setTracks(numbered);
      setDirty(false);
      setMessage({ kind: "ok", text: "Cambios guardados." });
    } else setMessage(await readError(res));
    setBusy(false);
  };

  const add = async () => {
    if (!link.trim() || !confirmPublish()) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/music", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: link }),
    });
    if (res.ok) {
      setLink("");
      await load();
      setMessage({ kind: "ok", text: "Pieza agregada al final. Ajusta sus textos si hace falta." });
    } else setMessage(await readError(res));
    setBusy(false);
  };

  if (!tracks) return <p className="admin-note">{message?.text ?? "Cargando…"}</p>;

  return (
    <>
      <section className="admin-toolbar" aria-label="Agregar pieza">
        <label className="grow">
          Enlace de SoundCloud o YouTube
          <input
            type="url"
            value={link}
            placeholder="https://soundcloud.com/… o https://youtu.be/…"
            disabled={busy || dirty}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void add()}
          />
        </label>
        <button type="button" className="admin-btn primary" disabled={busy || dirty || !link.trim()} onClick={() => void add()}>
          + Agregar
        </button>
        <button type="button" className="admin-btn primary" disabled={busy || !dirty} onClick={() => void save()}>
          Guardar cambios
        </button>
      </section>

      {dirty && <p className="admin-hint">Tienes cambios sin guardar. Guárdalos antes de agregar otra pieza.</p>}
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
        {tracks.map((track, index) => (
          <li key={track.id} className={track.hidden ? "admin-photo is-hidden" : "admin-photo"}>
            {/* Portada externa de la plataforma: vista previa del panel */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={track.poster} alt="" width={96} height={96} loading="lazy" referrerPolicy="no-referrer" />
            <div className="admin-photo-fields">
              <label>
                Título
                <input value={track.title} onChange={(e) => edit(track.id, { title: e.target.value })} />
              </label>
              <label>
                Resaltado (color)
                <input value={track.accent} onChange={(e) => edit(track.id, { accent: e.target.value })} />
              </label>
              <label className="wide">
                Subtítulo
                <input value={track.subtitle} onChange={(e) => edit(track.id, { subtitle: e.target.value })} />
              </label>
              <label className="wide">
                Título del reproductor (accesibilidad)
                <input value={track.playerTitle} onChange={(e) => edit(track.id, { playerTitle: e.target.value })} />
              </label>
              <label className="check">
                <input type="checkbox" checked={!track.hidden} onChange={(e) => edit(track.id, { hidden: e.target.checked ? undefined : true })} />
                Visible en la página
              </label>
              <small>
                {PLATFORM[track.kind]} ·{" "}
                <a href={track.url} target="_blank" rel="noopener noreferrer">
                  {track.url}
                </a>
              </small>
            </div>
            <div className="admin-photo-actions">
              <button type="button" className="admin-btn" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="Subir posición">
                ↑
              </button>
              <button type="button" className="admin-btn" disabled={busy || index === tracks.length - 1} onClick={() => move(index, 1)} aria-label="Bajar posición">
                ↓
              </button>
              {confirmDelete === track.id ? (
                <>
                  <button type="button" className="admin-btn danger" disabled={busy} onClick={() => remove(track.id)}>
                    Sí, quitar
                  </button>
                  <button type="button" className="admin-btn" onClick={() => setConfirmDelete(null)}>
                    Cancelar
                  </button>
                </>
              ) : (
                <button type="button" className="admin-btn danger-outline" disabled={busy} onClick={() => setConfirmDelete(track.id)}>
                  Quitar
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {tracks.length === 0 && <p className="admin-note">No hay piezas. Agrega la primera con un enlace.</p>}
    </>
  );
}
