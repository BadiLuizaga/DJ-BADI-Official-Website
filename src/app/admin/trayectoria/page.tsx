import Link from "next/link";

import TrajectoryManager from "./TrajectoryManager";

export default function AdminTrajectoryPage() {
  return (
    <main className="admin-main">
      <Link href="/admin" className="admin-back">
        ← Volver al panel
      </Link>
      <header className="admin-header">
        <span className="admin-kicker">TRAYECTORIA</span>
        <h1>Escenarios, eventos y colaboraciones</h1>
        <p>
          Edita los lugares donde has tocado, los tipos de evento, las
          colaboraciones y el evento destacado. Para publicar, haz commit y push.
        </p>
      </header>
      <TrajectoryManager />
    </main>
  );
}
