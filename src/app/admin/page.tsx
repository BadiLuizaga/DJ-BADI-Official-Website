import { connection } from "next/server";

import { readSummary } from "@/lib/analytics/server";

import AdminDashboard from "./AdminDashboard";
import { TrafficMetrics } from "./_components/Analytics";

export default async function AdminPage() {
  await connection();
  const result = await readSummary(30);

  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Resumen</h1>
        <p>Tráfico, contenido y redes de DJ BADI.</p>
      </div>
      <AdminDashboard traffic={<TrafficMetrics result={result} days={30} />} />
    </main>
  );
}
