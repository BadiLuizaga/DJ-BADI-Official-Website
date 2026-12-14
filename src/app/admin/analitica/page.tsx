import Link from "next/link";
import { connection } from "next/server";

import { readSummary } from "@/lib/analytics/ga";
import { MIN_DATE, parseRange, PERIODS, todayISO } from "@/lib/analytics/range";

import { DailyChart, Interactions, TrafficMetrics } from "../_components/Analytics";

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string; desde?: string; hasta?: string }>;
}) {
  await connection();
  const today = todayISO();
  const { range, preset, error } = parseRange(await searchParams, today);
  const result = await readSummary(range);
  const data = result.state === "ok" && result.data.since && range.to >= result.data.since ? result.data : null;

  return (
    <main className="admin-main">
      <div className="admin-header admin-header-row">
        <div>
          <h1>Analítica web</h1>
          <p>Visitas e interacciones reales del sitio, sin contar las del administrador.</p>
        </div>
        <nav className="admin-periods" aria-label="Periodo">
          {PERIODS.map((p) => (
            <Link key={p} href={`/admin/analitica?dias=${p}`} aria-current={p === preset && !error ? "page" : undefined}>
              {p} días
            </Link>
          ))}
        </nav>
      </div>

      {/* La clave renueva los campos al cambiar de periodo */}
      <form key={`${range.from}-${range.to}`} action="/admin/analitica" className="admin-toolbar">
        <label>
          Desde
          <input type="date" name="desde" defaultValue={range.from} min={MIN_DATE} max={today} required />
        </label>
        <label>
          Hasta
          <input type="date" name="hasta" defaultValue={range.to} min={MIN_DATE} max={today} required />
        </label>
        <button type="submit" className="admin-btn">
          Consultar
        </button>
      </form>
      {error && (
        <div className="admin-message error" role="alert">
          <p>{error} Se muestran los últimos 30 días.</p>
        </div>
      )}

      <TrafficMetrics result={result} range={range} />

      <section className="admin-card">
        <h2>Páginas vistas y sesiones por día</h2>
        {data && data.daily.length > 0 ? (
          <DailyChart daily={data.daily} />
        ) : (
          <div className="admin-empty">
            <p>Sin datos para mostrar.</p>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Eventos principales</h2>
        {data && data.interactions.length > 0 ? (
          <Interactions items={data.interactions} />
        ) : (
          <div className="admin-empty">
            <p>Sin interacciones para mostrar.</p>
            <small>WhatsApp, Booking, música, videos y redes sociales.</small>
          </div>
        )}
      </section>
    </main>
  );
}
