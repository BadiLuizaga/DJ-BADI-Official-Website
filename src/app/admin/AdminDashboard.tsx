"use client";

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

export default function AdminDashboard() {
  const [datasets, setDatasets] = useState<DatasetStatus[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/data", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json: { datasets: DatasetStatus[] }) => !cancelled && setDatasets(json.datasets))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) return <p className="admin-note">No se pudo cargar el estado de los datos.</p>;
  if (!datasets) return <p className="admin-note">Cargando…</p>;

  return (
    <section aria-label="Archivos de datos" className="admin-grid">
      {datasets.map((d) => (
        <article key={d.name} className="admin-card">
          <div className="admin-card-top">
            <h2>{d.label}</h2>
            <span className={d.valid ? "admin-badge ok" : "admin-badge bad"}>
              {d.valid ? "VÁLIDO" : "CON ERRORES"}
            </span>
          </div>
          <p className="admin-summary">{d.summary}</p>
          <code className="admin-file">src/data/{d.file}</code>
          {d.name === "galeria" && (
            <Link href="/admin/galeria" className="admin-link">
              Administrar galería →
            </Link>
          )}
          {d.name === "perfil" && (
            <>
              <Link href="/admin/perfil" className="admin-link">
                Administrar perfil →
              </Link>
              <Link href="/admin/imagenes" className="admin-link">
                Imágenes principales →
              </Link>
            </>
          )}
          {d.name === "trayectoria" && (
            <Link href="/admin/trayectoria" className="admin-link">
              Administrar trayectoria →
            </Link>
          )}
          {d.name === "musica" && (
            <Link href="/admin/musica" className="admin-link">
              Administrar música →
            </Link>
          )}
          {!d.valid && (
            <ul className="admin-errors">
              {d.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </section>
  );
}
