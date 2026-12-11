import { connection } from "next/server";

import { getAdminConfig, SESSION_SECONDS } from "@/lib/admin/auth";
import { checkGithub, contentMode } from "@/lib/admin/repo";
import { GA_ENV } from "@/lib/analytics/ga";
import { NETWORKS } from "@/lib/social/networks";
import LogoutButton from "../LogoutButton";

const CONTENT_STATUS = {
  github: "Guarda en GitHub y publica",
  local: "Guarda en los archivos de este equipo",
  readonly: "Solo lectura",
};

/** Qué variables faltan para cada conexión (nunca se muestran sus valores). */
function connections() {
  const missing = (names: readonly string[]) => names.filter((n) => !process.env[n]?.trim());
  return [
    { name: "Guardado en GitHub", missing: missing(["GITHUB_TOKEN", "GITHUB_REPO"]) },
    { name: "Medición del sitio (GA4)", missing: missing(["NEXT_PUBLIC_GA_ID"]) },
    { name: "Estadísticas de GA4 en el panel", missing: missing(GA_ENV) },
    { name: "Instagram", missing: missing(NETWORKS.instagram.env) },
    { name: "TikTok", missing: missing(NETWORKS.tiktok.env) },
  ];
}

export default async function AdminSettingsPage() {
  await connection(); // el usuario se lee al atender la petición, no en el build
  const username = getAdminConfig()?.username ?? "No configurado";
  const github = await checkGithub();

  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Configuración</h1>
        <p>Tu cuenta y la seguridad del panel.</p>
      </div>

      <section className="admin-card">
        <h2>Cuenta</h2>
        <dl className="admin-facts">
          <div>
            <dt>Usuario</dt>
            <dd>{username}</dd>
          </div>
          <div>
            <dt>Duración de la sesión</dt>
            <dd>{SESSION_SECONDS / 3600} horas</dd>
          </div>
        </dl>
        <LogoutButton />
      </section>

      <section className="admin-card">
        <h2>Conexiones</h2>
        <p className="admin-summary">Contenido: {CONTENT_STATUS[contentMode()]}.</p>
        {github && (
          <p className="admin-summary" role="status">
            <span className={github.ok ? "admin-badge" : "admin-badge off"}>{github.ok ? "Conectado" : "Con error"}</span>{" "}
            {github.message}
          </p>
        )}
        <dl className="admin-facts">
          {connections().map((c) => (
            <div key={c.name}>
              <dt>{c.name}</dt>
              <dd>{c.missing.length === 0 ? "Variables configuradas" : `Falta ${c.missing.join(", ")}`}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="admin-card">
        <h2>Contraseña</h2>
        <p className="admin-summary">
          Por seguridad se cambia fuera del panel: ejecuta <code>npm run admin:setup</code>, copia los valores en{" "}
          <code>.env.local</code> y en las variables de Vercel, y vuelve a desplegar.
        </p>
        <p className="admin-summary">Tras 5 intentos fallidos desde una misma conexión, el acceso se pausa hasta 15 minutos.</p>
      </section>

      <section className="admin-card">
        <div className="admin-card-top">
          <h2>Verificación de correo</h2>
          <span className="admin-badge off">No disponible</span>
        </div>
        <p className="admin-summary">
          Necesita un servicio de envío de correo, que todavía no está configurado. Hoy el acceso usa solo usuario y
          contraseña.
        </p>
      </section>
    </main>
  );
}
