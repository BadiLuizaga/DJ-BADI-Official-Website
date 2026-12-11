import { ExternalLink } from "lucide-react";

type Props = {
  network: string;
  handle: string;
  url: string;
  metrics: string[];
  steps: string[];
};

/** Vista de una red social todavía sin conectar: no muestra cifras que no vengan de su API. */
export default function SocialPage({ network, handle, url, metrics, steps }: Props) {
  return (
    <main className="admin-main">
      <div className="admin-header admin-header-row">
        <div>
          <h1>{network}</h1>
          <p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="admin-link">
              @{handle} <ExternalLink size={14} aria-hidden="true" />
            </a>
          </p>
        </div>
        <span className="admin-badge off">Sin conectar</span>
      </div>

      <dl className="admin-metrics">
        {metrics.map((label) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd aria-label="Sin datos">—</dd>
          </div>
        ))}
      </dl>

      <section className="admin-card">
        <h2>Evolución de seguidores</h2>
        <div className="admin-empty">
          <p>Todavía no hay historial.</p>
          <small>Se empezará a guardar una captura diaria desde el día en que conectes la cuenta.</small>
        </div>
      </section>

      <section className="admin-card">
        <h2>Para conectar la cuenta</h2>
        <ol className="admin-steps">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </main>
  );
}
