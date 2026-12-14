import "server-only";

import type { Post, Profile, ProfileOptions } from "./networks";

/**
 * API de Instagram con inicio de sesión de Instagram (graph.instagram.com).
 * Permisos: instagram_business_basic e instagram_business_manage_insights.
 * Lo que la API no entrega queda como null: nunca se estima ni se rellena.
 */
const BASE = "https://graph.instagram.com";
const HANDLE = "badi._luizaga";
export const PERIODS = [7, 14, 28];
export const DEFAULT_DAYS = 28;
const POSTS = 12;

/** Métricas de la cuenta: nombre en la API y etiqueta del panel. */
const ACCOUNT_METRICS: [string, string][] = [
  ["reach", "Alcance"],
  ["views", "Visualizaciones"],
  ["accounts_engaged", "Cuentas que interactuaron"],
  ["total_interactions", "Interacciones"],
  ["likes", "Me gusta"],
  ["comments", "Comentarios"],
  ["saves", "Guardados"],
  ["shares", "Compartidos"],
  ["profile_links_taps", "Toques en enlaces del perfil"],
];

// En las publicaciones «guardados» se llama `saved` (en la cuenta, `saves`)
const MEDIA_METRICS = ["reach", "views", "total_interactions", "saved", "shares"];

class InstagramError extends Error {
  constructor(
    message: string,
    readonly code?: number
  ) {
    super(message);
  }
}

function explain(code: number | undefined, message: string) {
  if (code === 190) return "El token no es válido o venció: genera uno nuevo y actualiza INSTAGRAM_ACCESS_TOKEN.";
  if (code === 10 || code === 200) return "Falta un permiso: el token necesita instagram_business_manage_insights.";
  if (code === 4 || code === 17 || code === 32 || code === 613) return "Se alcanzó el límite de consultas. Intenta más tarde.";
  return message;
}

type Insight = { name: string; total_value?: { value?: number }; values?: { value?: number }[] };
type Media = {
  id: string;
  caption?: string;
  permalink: string;
  media_product_type?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
};

export async function readInstagram({ days = DEFAULT_DAYS, detail = false }: ProfileOptions): Promise<Profile> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN!.trim();

  async function get<T>(path: string): Promise<T> {
    const response = await fetch(`${BASE}/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json().catch(() => ({}))) as T & { error?: { message?: string; code?: number } };
    if (!response.ok || body.error) {
      const { code, message = `Respuesta ${response.status}` } = body.error ?? {};
      throw new InstagramError(explain(code, message), code);
    }
    return body;
  }

  const me = await get<{ username?: string; account_type?: string; followers_count: number; media_count?: number }>(
    "me?fields=username,account_type,followers_count,media_count"
  );
  // El token de otra cuenta mostraría cifras ajenas como si fueran de DJ BADI
  if (me.username && me.username.toLowerCase() !== HANDLE) {
    throw new InstagramError(`El token es de @${me.username}, no de @${HANDLE}.`);
  }

  const until = Math.floor(Date.now() / 1000);
  const since = until - days * 86_400;
  const account = (metrics: string) =>
    get<{ data: Insight[] }>(
      `me/insights?metric=${metrics}&period=day&metric_type=total_value&since=${since}&until=${until}`
    ).then((r) => r.data);

  let notice: string | undefined;
  const names = ACCOUNT_METRICS.map(([name]) => name);
  // Todas en una consulta; si Meta rechaza alguna, se piden una a una para conservar el resto
  const insights = await account(names.join(",")).catch(async () => {
    const results = await Promise.allSettled(names.map(account));
    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      const reason = failed.reason instanceof Error ? failed.reason.message : "sin detalle";
      notice = `Instagram no entregó algunas estadísticas: ${reason}`;
    }
    return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  });
  const total = (name: string) => insights.find((i) => i.name === name)?.total_value?.value ?? null;

  const media = await get<{ data: Media[] }>(
    `me/media?fields=id,caption,permalink,media_product_type,timestamp,like_count,comments_count&limit=${detail ? POSTS : 1}`
  ).catch(() => null);

  const posts: Post[] = await Promise.all(
    (detail ? (media?.data ?? []) : []).map(async (m) => {
      const reel = m.media_product_type === "REELS";
      const wanted = reel ? [...MEDIA_METRICS, "ig_reels_avg_watch_time"] : MEDIA_METRICS;
      // Algunas publicaciones no tienen estadísticas (p. ej. anteriores a la cuenta profesional)
      const data = await get<{ data: Insight[] }>(`${m.id}/insights?metric=${wanted.join(",")}`)
        .then((r) => r.data)
        .catch(() => []);
      const metric = (name: string) => {
        const found = data.find((i) => i.name === name);
        return found?.values?.[0]?.value ?? found?.total_value?.value;
      };
      const watch = metric("ig_reels_avg_watch_time");
      return {
        id: m.id,
        title: m.caption?.split("\n")[0].slice(0, 80) || "Publicación sin texto",
        url: m.permalink,
        kind: reel ? "Reel" : "Publicación",
        date: m.timestamp?.slice(0, 10),
        views: metric("views"),
        reach: metric("reach"),
        likes: m.like_count,
        comments: m.comments_count,
        saved: metric("saved"),
        shares: metric("shares"),
        interactions: metric("total_interactions"),
        // La API la entrega en milisegundos
        watchSeconds: watch === undefined ? undefined : watch / 1000,
      };
    })
  );

  return {
    followers: me.followers_count,
    stats: [
      ["Seguidores", me.followers_count],
      ["Publicaciones", me.media_count ?? null],
      ...ACCOUNT_METRICS.map(([name, label]): [string, number | null] => [`${label} (${days} días)`, total(name)]),
    ],
    posts,
    notice,
  };
}
