import AdminDashboard from "./AdminDashboard";
import LogoutButton from "./LogoutButton";

export default function AdminPage() {
  return (
    <main className="admin-main">
      <header className="admin-header">
        <span className="admin-kicker">PANEL ADMINISTRATIVO</span>
        <h1>DJ BADI · Contenido</h1>
        <p>
          Aquí se administran los datos de la página. Los cambios se guardan en
          los archivos <code>src/data/*.json</code> y en <code>public/gallery</code>;
          para publicarlos, haz commit y push.
        </p>
      </header>
      <AdminDashboard />
      <p style={{ marginTop: 32 }}>
        <LogoutButton />
      </p>
    </main>
  );
}
