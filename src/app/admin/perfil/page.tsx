import ProfileManager from "./ProfileManager";

export default function AdminProfilePage() {
  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Datos del artista</h1>
        <p>
          Nombre, biografía, géneros, redes y WhatsApp.
        </p>
      </div>
      <ProfileManager />
    </main>
  );
}
