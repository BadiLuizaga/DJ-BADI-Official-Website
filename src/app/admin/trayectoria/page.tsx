import TrajectoryManager from "./TrajectoryManager";

export default function AdminTrajectoryPage() {
  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Escenarios, eventos y colaboraciones</h1>
        <p>
          Edita los lugares donde has tocado, los tipos de evento, las
          colaboraciones y el evento destacado.
        </p>
      </div>
      <TrajectoryManager />
    </main>
  );
}
