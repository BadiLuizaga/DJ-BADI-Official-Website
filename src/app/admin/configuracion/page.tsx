import { connection } from "next/server";

import { getAdminConfig, SESSION_SECONDS } from "@/lib/admin/auth";
import LogoutButton from "../LogoutButton";

export default async function AdminSettingsPage() {
  await connection(); // el usuario se lee al atender la petición, no en el build
  const username = getAdminConfig()?.username ?? "No configurado";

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
