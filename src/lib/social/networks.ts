import "server-only";

import { readInstagram } from "./instagram";

/** Instagram y TikTok por sus API oficiales. No se estima ni se rellena nada. */
export type NetworkId = "instagram" | "tiktok";

export type Post = {
  id: string;
  title: string;
  url: string;
  views?: number;
  likes?: number;
  comments?: number;
  /** Datos que solo entrega Instagram. */
  kind?: string;
  date?: string;
  reach?: number;
  saved?: number;
  shares?: number;
  interactions?: number;
  watchSeconds?: number;
};

/** `days`: periodo de las estadísticas. `detail`: incluir el rendimiento de cada publicación. */
export type ProfileOptions = { days?: number; detail?: boolean };

export type Profile = {
  followers: number;
  /** Cifras a mostrar, en orden. null = la API no la entregó. */
  stats: [string, number | null][];
  posts: Post[];
  notice?: string;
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

export async function readProfile(id: NetworkId, options: ProfileOptions = {}): Promise<ProfileResult> {
  if (!configured(id)) return { state: "unconfigured" };
  try {
    return { state: "ok", data: await (id === "instagram" ? readInstagram(options) : tiktok()) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error(`${NETWORKS[id].name}:`, message);
    return { state: "error", message };
  }
}
