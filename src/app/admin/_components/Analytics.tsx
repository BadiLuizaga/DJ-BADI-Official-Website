import { analyticsCollecting, type Summary, type SummaryResult } from "@/lib/analytics/server";

const number = new Intl.NumberFormat("es-BO");
const formatDay = (day: string) => day.split("-").reverse().join("/");

const INTERACTION_NAMES: Record<string, string> = {
  whatsapp_click: "Clic en WhatsApp",
  booking_click: "Clic en Contrataciones / Booking",
  booking_submit: "Reserva enviada a WhatsApp",
  music_play: "Reproducción de música",
  video_play: "Reproducción de video",
  music_link: "Enlace de música",
  video_link: "Enlace de video",
  social_click: "Enlace a red social",
};

const METRICS: [string, keyof Summary["totals"]][] = [
  ["Visitantes únicos", "visitors"],
  ["Visitas", "visits"],
  ["Sesiones", "sessions"],
  ["Clics en WhatsApp", "whatsapp"],
  ["Clics en Booking", "bookingClicks"],
  ["Reservas enviadas", "bookingSubmits"],
];

/** Cifras del periodo, desde cuándo se miden y qué falta si no hay datos. */
export function TrafficMetrics({ result, days }: { result: SummaryResult; days: number }) {
  const data = result.state === "ok" && result.data.since ? result.data : null;
  return (
    <>
      <dl className="admin-metrics">
        {METRICS.map(([label, key]) => (
          <div key={key}>
            <dt>{label}</dt>
            {data ? <dd>{number.format(data.totals[key])}</dd> : <dd aria-label="Sin datos">—</dd>}
          </div>
        ))}
      </dl>
      <p className="admin-note">
        {data
          ? `Últimos ${days} días. Se recopilan datos desde el ${formatDay(data.since!)}.`
          : result.state === "unconfigured"
            ? "La medición no está activada: faltan las variables SUPABASE_URL y SUPABASE_SECRET_KEY."
            : result.state === "error"
              ? "No se pudo consultar Supabase. Comprueba que el proyecto esté activo y que la migración esté aplicada."
              : "Base de datos conectada. Todavía no se ha registrado ninguna visita."}
        {result.state === "ok" && !analyticsCollecting() &&
          " Desde este equipo no se registran visitas; solo desde el sitio publicado."}
      </p>
    </>
  );
}

export function DailyChart({ daily }: { daily: Summary["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => Math.max(d.visits, d.sessions)));
  const top = Math.ceil(max / 2) * 2;
  const height = (value: number) => ({ height: `${(value / top) * 100}%` });

  return (
    <>
      <ul className="admin-legend">
        <li><i className="visits" />Visitas</li>
        <li><i className="sessions" />Sesiones</li>
      </ul>
      <div className="admin-chart">
        <div className="admin-chart-axis" aria-hidden="true">
          <span>{number.format(top)}</span>
          <span>{number.format(top / 2)}</span>
          <span>0</span>
        </div>
        <ol className="admin-chart-plot">
          {daily.map((d, index) => (
            <li
              key={d.day}
              tabIndex={0}
              className={index < daily.length / 2 ? undefined : "end"}
              aria-label={`${formatDay(d.day)}: ${d.visits} visitas, ${d.sessions} sesiones`}
            >
              <i className="visits" style={height(d.visits)} />
              <i className="sessions" style={height(d.sessions)} />
              <span className="admin-tip" aria-hidden="true">
                <b>{formatDay(d.day)}</b>
                {number.format(d.visits)} visitas
                <br />
                {number.format(d.sessions)} sesiones
              </span>
            </li>
          ))}
        </ol>
        <div className="admin-chart-dates" aria-hidden="true">
          <span>{formatDay(daily[0].day)}</span>
          {daily.length > 1 && <span>{formatDay(daily[daily.length - 1].day)}</span>}
        </div>
      </div>

      <details className="admin-table-view">
        <summary>Ver como tabla</summary>
        <table>
          <thead>
            <tr><th>Día</th><th>Visitantes</th><th>Visitas</th><th>Sesiones</th></tr>
          </thead>
          <tbody>
            {[...daily].reverse().map((d) => (
              <tr key={d.day}>
                <td>{formatDay(d.day)}</td>
                <td>{d.visitors}</td>
                <td>{d.visits}</td>
                <td>{d.sessions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

export function Interactions({ items }: { items: Summary["interactions"] }) {
  const max = Math.max(...items.map((i) => i.total));
  return (
    <ul className="admin-bars">
      {items.map((i) => (
        <li key={`${i.type}-${i.label}`}>
          <span>
            {INTERACTION_NAMES[i.type] ?? i.type}
            {i.label && <small>{i.label}</small>}
          </span>
          <strong>{number.format(i.total)}</strong>
          <i style={{ width: `${(i.total / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}
