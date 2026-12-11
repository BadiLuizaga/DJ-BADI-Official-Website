"use client";

import { useCallback, useEffect, useState } from "react";

import { confirmPublish } from "../_components/publish";

type Collab = { name: string; instagram: string; description: string };
type Data = {
  venues: { clubs: string[]; restoBars: string[]; restoBarsReference: string };
  events: string[];
  collaborations: Collab[];
  featuredEvent: { name: string; venue: string; location: string; url: string | null };
};
type Message = { kind: "ok" | "error"; text: string; details?: string[] } | null;

function StringList({
  title,
  items,
  onChange,
}: {
  title: string;
  items: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const swap = (i: number, d: number) => {
    const t = i + d;
    if (t < 0 || t >= items.length) return;
    const next = [...items];
    [next[i], next[t]] = [next[t], next[i]];
    onChange(next);
  };
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    onChange([...items, v]);
    setDraft("");
  };
  return (
    <section className="admin-card">
      <h2>{title}</h2>
      <ul className="admin-list">
        {items.map((item, i) => (
          <li key={i}>
            <input
              value={item}
              aria-label={`${title} ${i + 1}`}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <button type="button" className="admin-btn" disabled={i === 0} onClick={() => swap(i, -1)} aria-label="Subir">
              ↑
            </button>
            <button type="button" className="admin-btn" disabled={i === items.length - 1} onClick={() => swap(i, 1)} aria-label="Bajar">
              ↓
            </button>
            <button type="button" className="admin-btn danger-outline" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              Quitar
            </button>
          </li>
        ))}
      </ul>
      <div className="admin-add-row">
        <input
          value={draft}
          placeholder="Agregar nuevo…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <button type="button" className="admin-btn primary" disabled={!draft.trim()} onClick={add}>
          + Agregar
        </button>
      </div>
    </section>
  );
}

async function readError(res: Response): Promise<Message> {
  try {
    const json = (await res.json()) as { error?: string; errors?: string[] };
    return { kind: "error", text: json.error ?? "No se pudo guardar.", details: json.errors };
  } catch {
    return { kind: "error", text: `Error ${res.status}` };
  }
}

export default function TrajectoryManager() {
  const [data, setData] = useState<Data | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/data/trayectoria", { cache: "no-store" });
    if (!res.ok) return setMessage(await readError(res));
    const json = (await res.json()) as { data: Data };
    setData(json.data);
    setDirty(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const update = (fn: (d: Data) => Data) => {
    setData((prev) => (prev ? fn(prev) : prev));
    setDirty(true);
    setMessage(null);
  };

  const save = async () => {
    if (!data) return;
    if (!confirmPublish()) return;
    setBusy(true);
    const clean = (list: string[]) => list.map((s) => s.trim());
    const payload: Data = {
      ...data,
      venues: {
        ...data.venues,
        clubs: clean(data.venues.clubs),
        restoBars: clean(data.venues.restoBars),
      },
      events: clean(data.events),
      featuredEvent: {
        ...data.featuredEvent,
        url: data.featuredEvent.url?.trim() ? data.featuredEvent.url.trim() : null,
      },
    };
    const res = await fetch("/api/admin/data/trayectoria", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setData(payload);
      setDirty(false);
      setMessage({ kind: "ok", text: "Cambios guardados." });
    } else setMessage(await readError(res));
    setBusy(false);
  };

  if (!data) return <p className="admin-note">{message?.text ?? "Cargando…"}</p>;

  const setCollab = (i: number, patch: Partial<Collab>) =>
    update((d) => ({
      ...d,
      collaborations: d.collaborations.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    }));
  const moveCollab = (i: number, delta: number) =>
    update((d) => {
      const t = i + delta;
      if (t < 0 || t >= d.collaborations.length) return d;
      const next = [...d.collaborations];
      [next[i], next[t]] = [next[t], next[i]];
      return { ...d, collaborations: next };
    });
  const f = data.featuredEvent;

  return (
    <>
      <section className="admin-toolbar">
        <button type="button" className="admin-btn primary" disabled={busy || !dirty} onClick={() => void save()}>
          Guardar cambios
        </button>
        {dirty && <span className="admin-hint">Tienes cambios sin guardar.</span>}
      </section>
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

      <StringList title="Clubes" items={data.venues.clubs} onChange={(clubs) => update((d) => ({ ...d, venues: { ...d.venues, clubs } }))} />
      <StringList title="Restobares" items={data.venues.restoBars} onChange={(restoBars) => update((d) => ({ ...d, venues: { ...d.venues, restoBars } }))} />
      <section className="admin-card">
        <h2>Referencia de restobares</h2>
        <label className="wide">
          Enlace https (TripAdvisor u otro)
          <input
            type="url"
            value={data.venues.restoBarsReference}
            onChange={(e) => update((d) => ({ ...d, venues: { ...d.venues, restoBarsReference: e.target.value } }))}
          />
        </label>
      </section>
      <StringList title="Tipos de evento" items={data.events} onChange={(events) => update((d) => ({ ...d, events }))} />

      <section className="admin-card">
        <h2>Colaboraciones</h2>
        <ol className="admin-photos">
          {data.collaborations.map((c, i) => (
            <li key={i} className="admin-photo">
              <div className="admin-photo-fields">
                <label>
                  Nombre
                  <input value={c.name} onChange={(e) => setCollab(i, { name: e.target.value })} />
                </label>
                <label>
                  Instagram (https)
                  <input type="url" value={c.instagram} onChange={(e) => setCollab(i, { instagram: e.target.value })} />
                </label>
                <label className="wide">
                  Descripción
                  <input value={c.description} onChange={(e) => setCollab(i, { description: e.target.value })} />
                </label>
              </div>
              <div className="admin-photo-actions">
                <button type="button" className="admin-btn" disabled={i === 0} onClick={() => moveCollab(i, -1)} aria-label="Subir">
                  ↑
                </button>
                <button type="button" className="admin-btn" disabled={i === data.collaborations.length - 1} onClick={() => moveCollab(i, 1)} aria-label="Bajar">
                  ↓
                </button>
                <button
                  type="button"
                  className="admin-btn danger-outline"
                  onClick={() => update((d) => ({ ...d, collaborations: d.collaborations.filter((_, j) => j !== i) }))}
                >
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="admin-btn primary"
          onClick={() =>
            update((d) => ({
              ...d,
              collaborations: [...d.collaborations, { name: "", instagram: "https://www.instagram.com/", description: "" }],
            }))
          }
        >
          + Agregar colaboración
        </button>
      </section>

      <section className="admin-card">
        <h2>Evento destacado</h2>
        <div className="admin-photo-fields">
          <label>
            Nombre
            <input value={f.name} onChange={(e) => update((d) => ({ ...d, featuredEvent: { ...d.featuredEvent, name: e.target.value } }))} />
          </label>
          <label>
            Lugar
            <input value={f.venue} onChange={(e) => update((d) => ({ ...d, featuredEvent: { ...d.featuredEvent, venue: e.target.value } }))} />
          </label>
          <label>
            Ubicación
            <input value={f.location} onChange={(e) => update((d) => ({ ...d, featuredEvent: { ...d.featuredEvent, location: e.target.value } }))} />
          </label>
          <label>
            Enlace (opcional, https)
            <input type="url" value={f.url ?? ""} onChange={(e) => update((d) => ({ ...d, featuredEvent: { ...d.featuredEvent, url: e.target.value } }))} />
          </label>
        </div>
      </section>
    </>
  );
}
