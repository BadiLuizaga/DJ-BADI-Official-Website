import AdminDashboard from "./AdminDashboard";

export default function AdminPage() {
  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Resumen</h1>
        <p>El estado de tu sitio y accesos directos a lo que más se edita.</p>
      </div>
      <AdminDashboard />
    </main>
  );
}
