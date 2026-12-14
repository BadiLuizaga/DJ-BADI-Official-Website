import Link from "next/link";
import { connection } from "next/server";

import { readSummary } from "@/lib/analytics/ga";
import { lastDays } from "@/lib/analytics/range";
import { NETWORKS, readProfile, type NetworkId } from "@/lib/social/networks";

import AdminDashboard from "./AdminDashboard";
import { TrafficMetrics } from "./_components/Analytics";

const IDS: NetworkId[] = ["instagram", "tiktok"];

export default async function AdminPage() {
  await connection();
  const range = lastDays(30);
  const [traffic, ...profiles] = await Promise.all([readSummary(range), ...IDS.map((id) => readProfile(id))]);

  const social = (
    <ul className="admin-rows">
      {IDS.map((id, i) => {
        const profile = profiles[i];
        return (
          <li key={id}>
            <Link href={`/admin/${id}`}>
              <span>
                <strong>{NETWORKS[id].name}</strong>
                <small>@{NETWORKS[id].handle}</small>
              </span>
              {profile.state === "ok" ? (
                <span className="admin-badge ok">
                  {new Intl.NumberFormat("es-BO").format(profile.data.followers)} seguidores
                </span>
              ) : (
                <span className={profile.state === "error" ? "admin-badge bad" : "admin-badge off"}>
                  {profile.state === "error" ? "Con error" : profile.state === "renew" ? "Por actualizar" : "Sin conectar"}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Resumen</h1>
        <p>Tráfico, contenido y redes de DJ BADI.</p>
      </div>
      <AdminDashboard traffic={<TrafficMetrics result={traffic} range={range} />} social={social} />
    </main>
  );
}
