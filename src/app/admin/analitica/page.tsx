const METRICS = ["Visitantes únicos", "Visitas", "Sesiones", "Clics en WhatsApp"];
const CHARTS = [
  ["Visitas por día", "Visitas y sesiones a lo largo del tiempo."],
  ["Interacciones", "WhatsApp, formulario de reserva, música, redes y galería."],
];

export default function AdminAnalyticsPage() {
  return (
    <main className="admin-main">
      <div className="admin-header admin-header-row">
        <div>
          <h1>Analítica web</h1>
          <p>La medición aún no está activada, así que no hay cifras que mostrar.</p>
        </div>
        <span className="admin-badge off">Sin medición</span>
      </div>

      <dl className="admin-metrics">
        {METRICS.map((label) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd aria-label="Sin datos">—</dd>
          </div>
        ))}
      </dl>

      {CHARTS.map(([title, description]) => (
        <section key={title} className="admin-card">
          <h2>{title}</h2>
          <div className="admin-empty">
            <p>Sin datos todavía.</p>
            <small>{description} Aparecerá cuando se conecte la base de datos y el sitio empiece a registrar visitas.</small>
          </div>
        </section>
      ))}
    </main>
  );
}
