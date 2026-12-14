import type { Summary, SummaryResult } from "@/lib/analytics/ga";
import type { Range } from "@/lib/analytics/range";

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
  ["Usuarios activos", "activeUsers"],
  ["Sesiones", "sessions"],
  ["Páginas vistas", "pageViews"],
  ["Clics en WhatsApp", "whatsapp"],
  ["Clics en Booking", "bookingClicks"],
  ["Reservas enviadas", "bookingSubmits"],
];

/** Cifras del periodo, desde cuándo se miden y qué falta si no hay datos. */
export function TrafficMetrics({ result, range }: { result: SummaryResult; range: Range }) {
  const since = result.state === "ok" ? result.data.since : null;
  // Un periodo anterior a la primera medición no tiene datos: no se muestra como ceros
  const data = result.state === "ok" && since && range.to >= since ? result.data : null;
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
          ? `Del ${formatDay(range.from)} al ${formatDay(range.to)}. Se recopilan datos desde el ${formatDay(since!)}. Google puede tardar hasta 48 horas en actualizar las cifras.`
          : result.state === "unconfigured"
            ? "La lectura de Google Analytics no está configurada. Revisa Configuración."
            : result.state === "error"
              ? `No se pudo consultar Google Analytics. ${result.message}`
              : since
                ? `No hay datos en este periodo: se recopilan desde el ${formatDay(since)}.`
                : "Google Analytics conectado. Todavía no hay visitas registradas."}
      </p>
    </>
  );
}

export function DailyChart({ daily }: { daily: Summary["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => Math.max(d.pageViews, d.sessions)));
  const top = Math.ceil(max / 2) * 2;
  const height = (value: number) => ({ height: `${(value / top) * 100}%` });

  return (
    <>
      <ul className="admin-legend">
        <li><i className="visits" />Páginas vistas</li>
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
              aria-label={`${formatDay(d.day)}: ${d.pageViews} páginas vistas, ${d.sessions} sesiones`}
            >
              <i className="visits" style={height(d.pageViews)} />
              <i className="sessions" style={height(d.sessions)} />
              <span className="admin-tip" aria-hidden="true">
                <b>{formatDay(d.day)}</b>
                {number.format(d.pageViews)} páginas vistas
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
            <tr><th>Día</th><th>Visitantes</th><th>Usuarios activos</th><th>Sesiones</th><th>Páginas vistas</th></tr>
          </thead>
          <tbody>
            {[...daily].reverse().map((d) => (
              <tr key={d.day}>
                <td>{formatDay(d.day)}</td>
                <td>{d.visitors}</td>
                <td>{d.activeUsers}</td>
                <td>{d.sessions}</td>
                <td>{d.pageViews}</td>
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
