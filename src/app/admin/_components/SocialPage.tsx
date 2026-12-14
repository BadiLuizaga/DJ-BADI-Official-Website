import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { readHistory } from "@/lib/social/history";
import { NETWORKS, readProfile, type NetworkId } from "@/lib/social/networks";

import CaptureButton from "./CaptureButton";
import RefreshButton from "./RefreshButton";
import { TikTokDisconnect, TikTokRenew } from "./TikTokSession";

const number = new Intl.NumberFormat("es-BO");
const formatDay = (day: string) => day.split("-").reverse().join("/");
const signed = (n: number) => `${n > 0 ? "+" : ""}${number.format(n)}`;

const clock = new Intl.DateTimeFormat("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

type Props = {
  id: NetworkId;
  /** Periodo elegido y los disponibles, si la red permite consultarlos. */
  days?: number;
  periods?: number[];
  /** Resultado de la última autorización. */
  message?: { kind: "ok" | "error"; text: string };
};

const duration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default async function SocialPage({ id, days, periods, message }: Props) {
  await connection();
  const network = NETWORKS[id];
  const [result, history] = await Promise.all([readProfile(id, { days, detail: true }), readHistory(id).catch(() => null)]);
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

      {result.state !== "unconfigured" && (
        <div className="admin-toolbar">
          {periods && (
            <nav className="admin-periods" aria-label="Periodo">
              {periods.map((p) => (
                <Link key={p} href={`/admin/${id}?dias=${p}`} aria-current={p === days ? "page" : undefined}>
                  {p} días
                </Link>
              ))}
            </nav>
          )}
          <span className="admin-spacer" />
          <RefreshButton />
          {id === "tiktok" && result.state !== "disconnected" && <TikTokDisconnect />}
        </div>
      )}
      {message && (
        <div className={`admin-message ${message.kind}`} role="status">
          <p>{message.text}</p>
        </div>
      )}
      {data?.notice && (
        <div className="admin-message error" role="status">
          <p>{data.notice}</p>
        </div>
      )}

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
            Cifras de la API oficial, consultadas a las {clock.format(new Date())}.
            {periods && " Las estadísticas pueden tardar hasta 48 horas; «—» significa que Instagram no entregó el dato."}
            {growth !== null && ` Crecimiento desde el ${formatDay(first!.date)}: ${signed(growth)} seguidores.`}
          </p>
        </>
      ) : result.state === "renew" ? (
        <TikTokRenew />
      ) : result.state === "disconnected" ? (
        <section className="admin-card">
          <h2>Cuenta sin conectar</h2>
          <p className="admin-summary">
            Autoriza a @{network.handle} en TikTok. La conexión queda guardada, cifrada, en este navegador.
          </p>
          {/* Enlace normal: es una ruta de la API que redirige a tiktok.com */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- <Link> precargaría la ruta */}
          <a href="/api/admin/social/tiktok/connect" className="admin-btn primary">
            Conectar TikTok
          </a>
        </section>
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
          <h2>{periods ? "Publicaciones y Reels recientes" : "Videos recientes"}</h2>
          {periods && <p className="admin-summary">Cifras acumuladas desde que se publicó cada una.</p>}
          <ul className="admin-rows">
            {data.posts.map((post) => (
              <li key={post.id}>
                <a href={post.url} target="_blank" rel="noopener noreferrer">
                  <span>
                    <strong>{post.title}</strong>
                    <small>
                      {[
                        post.kind,
                        post.date && formatDay(post.date),
                        post.durationSeconds !== undefined && `${duration(post.durationSeconds)} min`,
                        post.views !== undefined && `${number.format(post.views)} vistas`,
                        post.reach !== undefined && `${number.format(post.reach)} de alcance`,
                        post.likes !== undefined && `${number.format(post.likes)} me gusta`,
                        post.comments !== undefined && `${number.format(post.comments)} comentarios`,
                        post.saved !== undefined && `${number.format(post.saved)} guardados`,
                        post.shares !== undefined && `${number.format(post.shares)} compartidos`,
                        post.interactions !== undefined && `${number.format(post.interactions)} interacciones`,
                        post.watchSeconds !== undefined && `${number.format(post.watchSeconds)} s de visionado medio`,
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
