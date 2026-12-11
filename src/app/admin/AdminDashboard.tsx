"use client";

import { CalendarDays, ImagePlus, Music2, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type DatasetStatus = {
  name: string;
  label: string;
  file: string;
  summary: string;
  valid: boolean;
  errors: string[];
};

const WEB_METRICS = ["Visitantes únicos", "Visitas", "Sesiones", "Clics en WhatsApp"];

const ACTIONS = [
  { href: "/admin/galeria", label: "Subir fotos", Icon: ImagePlus },
  { href: "/admin/musica", label: "Agregar música", Icon: Music2 },
  { href: "/admin/trayectoria", label: "Editar trayectoria", Icon: CalendarDays },
  { href: "/admin/perfil", label: "Editar perfil", Icon: User },
];

const SOCIAL = [
  { href: "/admin/instagram", network: "Instagram", handle: "@badi._luizaga" },
  { href: "/admin/tiktok", network: "TikTok", handle: "@badi_luizaga" },
];

export default function AdminDashboard() {
  const [datasets, setDatasets] = useState<DatasetStatus[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/data", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json: { datasets: DatasetStatus[] }) => !cancelled && setDatasets(json.datasets))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return (
    <>
      <section aria-labelledby="web-metrics">
        <div className="admin-section-top">
          <h2 id="web-metrics">Tráfico del sitio</h2>
          <Link href="/admin/analitica" className="admin-link">
            Ver analítica
          </Link>
        </div>
        <dl className="admin-metrics">
          {WEB_METRICS.map((label) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd aria-label="Sin datos">—</dd>
            </div>
          ))}
        </dl>
        <p className="admin-note">La medición aún no está activada. No se muestran cifras estimadas.</p>
      </section>

      <div className="admin-columns">
        <section className="admin-card" aria-labelledby="content-status">
          <h2 id="content-status">Contenido del sitio</h2>
          {failed ? (
            <div className="admin-empty">
              <p>No se pudo leer el contenido.</p>
              <button
                type="button"
                className="admin-btn"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Reintentar
              </button>
            </div>
          ) : !datasets ? (
            <div className="admin-skeleton" role="status" aria-label="Cargando contenido">
              <i /> <i /> <i /> <i />
            </div>
          ) : (
            <ul className="admin-rows">
              {datasets.map((d) => (
                <li key={d.name}>
                  <Link href={`/admin/${d.name}`}>
                    <span>
                      <strong>{d.label}</strong>
                      <small>{d.summary}</small>
                    </span>
                    <span className={d.valid ? "admin-badge ok" : "admin-badge bad"}>
                      {d.valid ? "Válido" : "Con errores"}
                    </span>
                  </Link>
                  {!d.valid && (
                    <ul className="admin-errors">
                      {d.errors.map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div>
          <section className="admin-card" aria-labelledby="quick">
            <h2 id="quick">Accesos rápidos</h2>
            <div className="admin-quick">
              {ACTIONS.map(({ href, label, Icon }) => (
                <Link key={href} href={href} className="admin-btn">
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </div>
          </section>

          <section className="admin-card" aria-labelledby="social">
            <h2 id="social">Redes sociales</h2>
            <ul className="admin-rows">
              {SOCIAL.map((s) => (
                <li key={s.href}>
                  <Link href={s.href}>
                    <span>
                      <strong>{s.network}</strong>
                      <small>{s.handle}</small>
                    </span>
                    <span className="admin-badge off">Sin conectar</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="admin-card" aria-labelledby="activity">
            <h2 id="activity">Actividad reciente</h2>
            <div className="admin-empty">
              <p>Aún no se registra actividad.</p>
              <small>El historial de cambios requiere la base de datos.</small>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
