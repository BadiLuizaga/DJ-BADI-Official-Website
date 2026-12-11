import Link from "next/link";
import { connection } from "next/server";

import { readSummary } from "@/lib/analytics/server";

import { DailyChart, Interactions, TrafficMetrics } from "../_components/Analytics";

const PERIODS = [7, 30, 90];

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string }>;
}) {
  await connection();
  const requested = Number((await searchParams).dias);
  const days = PERIODS.includes(requested) ? requested : 30;
  const result = await readSummary(days);
  const data = result.state === "ok" && result.data.since ? result.data : null;

  return (
    <main className="admin-main">
      <div className="admin-header admin-header-row">
        <div>
          <h1>Analítica web</h1>
          <p>Visitas e interacciones reales del sitio, sin contar las del administrador.</p>
        </div>
        <nav className="admin-periods" aria-label="Periodo">
          {PERIODS.map((p) => (
            <Link key={p} href={`/admin/analitica?dias=${p}`} aria-current={p === days ? "page" : undefined}>
              {p} días
            </Link>
          ))}
        </nav>
      </div>

      <TrafficMetrics result={result} days={days} />

      <section className="admin-card">
        <h2>Visitas por día</h2>
        {data && data.daily.length > 0 ? (
          <DailyChart daily={data.daily} />
        ) : (
          <div className="admin-empty">
            <p>Sin datos todavía.</p>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Interacciones</h2>
        {data && data.interactions.length > 0 ? (
          <Interactions items={data.interactions} />
        ) : (
          <div className="admin-empty">
            <p>Sin interacciones registradas.</p>
            <small>WhatsApp, Booking, música, videos y redes sociales.</small>
          </div>
        )}
      </section>
    </main>
  );
}
