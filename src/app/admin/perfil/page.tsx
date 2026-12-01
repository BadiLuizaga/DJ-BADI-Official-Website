import Link from "next/link";

import ProfileManager from "./ProfileManager";

export default function AdminProfilePage() {
  return (
    <main className="admin-main">
      <Link href="/admin" className="admin-back">
        ← Volver al panel
      </Link>
      <header className="admin-header">
        <span className="admin-kicker">PERFIL</span>
        <h1>Datos del artista</h1>
        <p>
          Nombre, biografía, géneros, redes y WhatsApp. Para publicar, haz
          commit y push.
        </p>
      </header>
      <ProfileManager />
    </main>
  );
}
