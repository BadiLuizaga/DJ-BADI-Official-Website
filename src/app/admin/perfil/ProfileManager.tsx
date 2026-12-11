"use client";

import { useCallback, useEffect, useState } from "react";

import { confirmPublish } from "../_components/publish";

type Perfil = {
  name: string;
  fullName: string;
  profession: string;
  slogan: string;
  location: string;
  since: number;
  genres: string[];
  biography: string;
  social: { soundcloud: string; youtube: string; spotify: string; instagram?: string };
  whatsapp: { phone: string; quickMessage: string; directMessage: string };
};
type Message = { kind: "ok" | "error"; text: string; details?: string[] } | null;

export default function ProfileManager() {
  const [data, setData] = useState<Perfil | null>(null);
  const [genresText, setGenresText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/data/perfil", { cache: "no-store" });
    if (!res.ok) return setMessage({ kind: "error", text: "No se pudo cargar el perfil." });
    const json = (await res.json()) as { data: Perfil };
    setData(json.data);
    setGenresText(json.data.genres.join(", "));
    setDirty(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const patch = (fn: (d: Perfil) => Perfil) => {
    setData((prev) => (prev ? fn(prev) : prev));
    setDirty(true);
    setMessage(null);
  };

  const save = async () => {
    if (!data) return;
    if (!confirmPublish()) return;
    setBusy(true);
    const social = { ...data.social };
    if (!social.instagram?.trim()) delete social.instagram;
    const payload: Perfil = {
      ...data,
      genres: genresText.split(",").map((g) => g.trim()).filter(Boolean),
      social,
    };
    const res = await fetch("/api/admin/data/perfil", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setData(payload);
      setDirty(false);
      setMessage({ kind: "ok", text: "Cambios guardados." });
    } else {
      try {
        const j = (await res.json()) as { error?: string; errors?: string[] };
        setMessage({ kind: "error", text: j.error ?? "No se pudo guardar.", details: j.errors });
      } catch {
        setMessage({ kind: "error", text: `Error ${res.status}` });
      }
    }
    setBusy(false);
  };

  if (!data) return <p className="admin-note">{message?.text ?? "Cargando…"}</p>;

  const text = (label: string, value: string, set: (v: string) => void, type = "text") => (
    <label>
      {label}
      <input type={type} value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );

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

      <section className="admin-card">
        <h2>Datos generales</h2>
        <div className="admin-photo-fields">
          {text("Nombre artístico", data.name, (v) => patch((d) => ({ ...d, name: v })))}
          {text("Nombre completo", data.fullName, (v) => patch((d) => ({ ...d, fullName: v })))}
          {text("Profesión", data.profession, (v) => patch((d) => ({ ...d, profession: v })))}
          {text("Eslogan", data.slogan, (v) => patch((d) => ({ ...d, slogan: v })))}
          {text("Ubicación", data.location, (v) => patch((d) => ({ ...d, location: v })))}
          {text("Activo desde (año)", String(data.since), (v) => patch((d) => ({ ...d, since: Number.parseInt(v, 10) || 0 })), "number")}
          <label className="wide">
            Géneros (separados por coma)
            <input
              value={genresText}
              onChange={(e) => {
                setGenresText(e.target.value);
                setDirty(true);
                setMessage(null);
              }}
            />
          </label>
        </div>
      </section>

      <section className="admin-card">
        <h2>Biografía</h2>
        <textarea value={data.biography} onChange={(e) => patch((d) => ({ ...d, biography: e.target.value }))} />
      </section>

      <section className="admin-card">
        <h2>Redes</h2>
        <div className="admin-photo-fields">
          {text("SoundCloud", data.social.soundcloud, (v) => patch((d) => ({ ...d, social: { ...d.social, soundcloud: v } })), "url")}
          {text("YouTube", data.social.youtube, (v) => patch((d) => ({ ...d, social: { ...d.social, youtube: v } })), "url")}
          {text("Spotify", data.social.spotify, (v) => patch((d) => ({ ...d, social: { ...d.social, spotify: v } })), "url")}
          {text("Instagram (opcional)", data.social.instagram ?? "", (v) => patch((d) => ({ ...d, social: { ...d.social, instagram: v } })), "url")}
        </div>
      </section>

      <section className="admin-card">
        <h2>WhatsApp</h2>
        <div className="admin-photo-fields">
          {text("Teléfono (con código de país, solo números)", data.whatsapp.phone, (v) => patch((d) => ({ ...d, whatsapp: { ...d.whatsapp, phone: v } })))}
          <label className="wide">
            Mensaje rápido
            <input value={data.whatsapp.quickMessage} onChange={(e) => patch((d) => ({ ...d, whatsapp: { ...d.whatsapp, quickMessage: e.target.value } }))} />
          </label>
          <label className="wide">
            Mensaje directo
            <input value={data.whatsapp.directMessage} onChange={(e) => patch((d) => ({ ...d, whatsapp: { ...d.whatsapp, directMessage: e.target.value } }))} />
          </label>
        </div>
      </section>
    </>
  );
}
