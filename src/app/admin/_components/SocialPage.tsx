import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { readHistory } from "@/lib/social/history";
import { NETWORKS, readProfile, type NetworkId } from "@/lib/social/networks";

import CaptureButton from "./CaptureButton";

const number = new Intl.NumberFormat("es-BO");
const formatDay = (day: string) => day.split("-").reverse().join("/");
const signed = (n: number) => `${n > 0 ? "+" : ""}${number.format(n)}`;

export default async function SocialPage({ id }: { id: NetworkId }) {
  await connection();
  const network = NETWORKS[id];
  const [result, history] = await Promise.all([readProfile(id), readHistory(id).catch(() => null)]);
  const data = result.state === "ok" ? result.data : null;
  const first = history?.[0];
  const growth = data && first ? data.followers - first.followers : null;
  const recent = (history ?? []).slice(-60).reverse();
  const max = Math.max(1, ...recent.map((c) => c.followers));

  return (
    <main className="admin-main">
      <div className="admin-header admin-header-row">
        <div>
          <h1>{network.name}</h1>
          <p>
            <a href={network.url} target="_blank" rel="noopener noreferrer" className="admin-link">
              @{network.handle} <ExternalLink size={14} aria-hidden="true" />
            </a>
          </p>
        </div>
        <span className={data ? "admin-badge ok" : result.state === "error" ? "admin-badge bad" : "admin-badge off"}>
          {data ? "Conectada" : result.state === "error" ? "Con error" : "Sin conectar"}
        </span>
      </div>

      {data ? (
        <>
          <dl className="admin-metrics">
            {data.stats.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                {value === null ? <dd aria-label="No disponible">—</dd> : <dd>{number.format(value)}</dd>}
              </div>
            ))}
          </dl>
          <p className="admin-note">
            Cifras de la API oficial en este momento.
            {growth !== null && ` Crecimiento desde el ${formatDay(first!.date)}: ${signed(growth)} seguidores.`}
          </p>
        </>
      ) : (
        <section className="admin-card">
          <h2>{result.state === "error" ? "No se pudo consultar la cuenta" : "Cuenta sin conectar"}</h2>
          <p className="admin-summary">
            {result.state === "error"
              ? `${network.name} respondió: ${result.message}`
              : `Faltan variables de entorno: ${network.env.join(", ")}.`}
          </p>
          <Link href="/admin/configuracion" className="admin-link">
            Ver Configuración
          </Link>
        </section>
      )}

      <section className="admin-card">
        <div className="admin-card-top">
          <h2>Evolución de seguidores</h2>
          {data && <CaptureButton network={id} />}
        </div>
        {history === null ? (
          <div className="admin-empty">
            <p>No se pudo leer el historial.</p>
          </div>
        ) : recent.length === 0 ? (
          <div className="admin-empty">
            <p>Todavía no hay historial.</p>
            <small>Cada captura que guardes añade un punto. No se rellenan fechas anteriores.</small>
          </div>
        ) : (
          <ul className="admin-bars">
            {recent.map((c) => (
              <li key={c.date}>
                <span>{formatDay(c.date)}</span>
                <strong>{number.format(c.followers)}</strong>
                <i style={{ width: `${(c.followers / max) * 100}%` }} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {data && data.posts.length > 0 && (
        <section className="admin-card">
          <h2>Publicaciones recientes</h2>
          <ul className="admin-rows">
            {data.posts.map((post) => (
              <li key={post.id}>
                <a href={post.url} target="_blank" rel="noopener noreferrer">
                  <span>
                    <strong>{post.title}</strong>
                    <small>
                      {[
                        post.views !== undefined && `${number.format(post.views)} vistas`,
                        post.likes !== undefined && `${number.format(post.likes)} me gusta`,
                        post.comments !== undefined && `${number.format(post.comments)} comentarios`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
