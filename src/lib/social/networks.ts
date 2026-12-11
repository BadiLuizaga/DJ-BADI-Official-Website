import "server-only";

/** Instagram y TikTok por sus API oficiales. No se estima ni se rellena nada. */
export type NetworkId = "instagram" | "tiktok";

export type Post = {
  id: string;
  title: string;
  url: string;
  views?: number;
  likes?: number;
  comments?: number;
};

export type Profile = {
  followers: number;
  /** Cifras a mostrar, en orden. null = la API no la entregó. */
  stats: [string, number | null][];
  posts: Post[];
};

export type ProfileResult =
  | { state: "ok"; data: Profile }
  | { state: "unconfigured" }
  | { state: "error"; message: string };

export const NETWORKS = {
  instagram: {
    name: "Instagram",
    handle: "badi._luizaga",
    url: "https://www.instagram.com/badi._luizaga/",
    env: ["INSTAGRAM_ACCESS_TOKEN"],
  },
  tiktok: {
    name: "TikTok",
    handle: "badi_luizaga",
    url: "https://www.tiktok.com/@badi_luizaga",
    env: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REFRESH_TOKEN"],
  },
} as const;

export const isNetwork = (v: unknown): v is NetworkId => v === "instagram" || v === "tiktok";

const configured = (id: NetworkId) => NETWORKS[id].env.every((name) => process.env[name]?.trim());

type ApiError = { error?: string | { message?: string; code?: string | number }; error_description?: string };

async function getJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const body = (await response.json().catch(() => ({}))) as T & ApiError;
  const error = body.error;
  // TikTok incluye siempre `error`, con code "ok" cuando todo va bien
  const failed = !response.ok || typeof error === "string" || (!!error && error.code !== "ok");
  if (failed) {
    const detail = typeof error === "object" ? error.message : body.error_description;
    throw new Error(detail || `Respuesta ${response.status}`);
  }
  return body;
}

async function instagram(): Promise<Profile> {
  const auth = { headers: { Authorization: `Bearer ${process.env.INSTAGRAM_ACCESS_TOKEN!.trim()}` } };
  const base = "https://graph.instagram.com";
  const until = Math.floor(Date.now() / 1000);
  const since = until - 28 * 86_400;

  const me = await getJson<{ followers_count: number; media_count?: number }>(
    `${base}/me?fields=followers_count,media_count`,
    auth
  );
  // Las estadísticas y publicaciones requieren permisos aparte: si faltan, se omiten
  const [insights, media] = await Promise.all([
    getJson<{ data: { name: string; total_value?: { value: number } }[] }>(
      `${base}/me/insights?metric=reach,total_interactions&period=day&metric_type=total_value&since=${since}&until=${until}`,
      auth
    ).catch(() => null),
    getJson<{
      data: { id: string; caption?: string; permalink: string; like_count?: number; comments_count?: number }[];
    }>(`${base}/me/media?fields=id,caption,permalink,like_count,comments_count&limit=6`, auth).catch(() => null),
  ]);
  const insight = (name: string) => insights?.data.find((d) => d.name === name)?.total_value?.value ?? null;

  return {
    followers: me.followers_count,
    stats: [
      ["Seguidores", me.followers_count],
      ["Publicaciones", me.media_count ?? null],
      ["Alcance (28 días)", insight("reach")],
      ["Interacciones (28 días)", insight("total_interactions")],
    ],
    posts: (media?.data ?? []).map((m) => ({
      id: m.id,
      title: m.caption?.split("\n")[0].slice(0, 80) || "Publicación sin texto",
      url: m.permalink,
      likes: m.like_count,
      comments: m.comments_count,
    })),
  };
}

let tiktokToken: { value: string; expires: number } | null = null;

/** El token de acceso dura 24 h: se obtiene con el de renovación (dura 365 días). */
async function tiktokAccess() {
  if (tiktokToken && tiktokToken.expires > Date.now() + 60_000) return tiktokToken.value;
  const refresh = process.env.TIKTOK_REFRESH_TOKEN!.trim();
  const data = await getJson<{ access_token: string; expires_in: number; refresh_token?: string }>(
    "https://open.tiktokapis.com/v2/oauth/token/",
    {
      method: "POST",
      body: new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY!.trim(),
        client_secret: process.env.TIKTOK_CLIENT_SECRET!.trim(),
        grant_type: "refresh_token",
        refresh_token: refresh,
      }),
    }
  );
  if (data.refresh_token && data.refresh_token !== refresh) {
    console.warn("TikTok entregó un token de renovación nuevo: ejecuta otra vez scripts/tiktok-token.mjs.");
  }
  tiktokToken = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

type TikTokVideo = {
  id: string;
  title?: string;
  share_url: string;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
};

async function tiktok(): Promise<Profile> {
  const headers = { Authorization: `Bearer ${await tiktokAccess()}`, "Content-Type": "application/json" };
  const base = "https://open.tiktokapis.com/v2";
  const [info, videos] = await Promise.all([
    getJson<{ data: { user: { follower_count: number; likes_count?: number; video_count?: number } } }>(
      `${base}/user/info/?fields=follower_count,likes_count,video_count`,
      { headers }
    ),
    getJson<{ data: { videos?: TikTokVideo[] } }>(
      `${base}/video/list/?fields=id,title,share_url,view_count,like_count,comment_count`,
      { method: "POST", headers, body: JSON.stringify({ max_count: 6 }) }
    ).catch(() => null),
  ]);
  const user = info.data.user;

  return {
    followers: user.follower_count,
    stats: [
      ["Seguidores", user.follower_count],
      ["Me gusta", user.likes_count ?? null],
      ["Videos", user.video_count ?? null],
    ],
    posts: (videos?.data.videos ?? []).map((v) => ({
      id: v.id,
      title: v.title?.slice(0, 80) || "Video sin título",
      url: v.share_url,
      views: v.view_count,
      likes: v.like_count,
      comments: v.comment_count,
    })),
  };
}

export async function readProfile(id: NetworkId): Promise<ProfileResult> {
  if (!configured(id)) return { state: "unconfigured" };
  try {
    return { state: "ok", data: await (id === "instagram" ? instagram() : tiktok()) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error(`${NETWORKS[id].name}:`, message);
    return { state: "error", message };
  }
}
