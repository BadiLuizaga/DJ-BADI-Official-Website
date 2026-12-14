import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { cookies } from "next/headers";

import type { Profile, ProfileOptions } from "./networks";

/**
 * TikTok Login Kit y Display API.
 *
 * TikTok cambia el token de renovación en cada renovación e invalida el anterior,
 * así que no puede vivir en una variable de entorno. Sin base de datos, el
 * servidor lo guarda CIFRADO en una cookie httpOnly del navegador del
 * administrador: el navegador lo conserva, pero no puede leerlo ni usarlo.
 */
const API = "https://open.tiktokapis.com/v2";
const HANDLE = "badi_luizaga";
const SCOPES = ["user.info.basic", "user.info.profile", "user.info.stats", "video.list"];
const VIDEOS = 12;

export const TOKEN_COOKIE = "badi_tiktok";
export const STATE_COOKIE = "badi_tiktok_state";
export const STATE_PATH = "/api/admin/social/tiktok";

export type Tokens = { access: string; refresh: string; accessExpires: number; refreshExpires: number };

/** Falta autorizar la cuenta (`disconnected`) o renovar el token de acceso (`renew`). */
export class TikTokAuth extends Error {
  constructor(readonly reason: "disconnected" | "renew") {
    super(reason);
  }
}

/** Error al autorizar o renovar, con el código OAuth de TikTok si lo hay. */
export class TikTokError extends Error {
  constructor(
    message: string,
    readonly code?: string
  ) {
    super(message);
  }
}

const env = (name: string) => process.env[name]?.trim() ?? "";
const now = () => Math.floor(Date.now() / 1000);

/* ---- Cifrado de las cookies ---- */

const key = () => {
  const secret = env("ADMIN_SESSION_SECRET");
  if (secret.length < 32) throw new TikTokError("Falta ADMIN_SESSION_SECRET.");
  return createHash("sha256").update(`tiktok:${secret}`).digest();
};

export function seal(value: object): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

/** null si la cookie falta, fue alterada o se cifró con otro secreto. */
export function unseal<T>(value: string | undefined): T | null {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

export const readTokens = async () => unseal<Tokens>((await cookies()).get(TOKEN_COOKIE)?.value);

export const tokenCookie = (tokens: Tokens) => ({
  name: TOKEN_COOKIE,
  value: seal(tokens),
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: Math.max(0, tokens.refreshExpires - now()),
});

/* ---- OAuth ---- */

export function authorizeUrl(state: string): string {
  const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
  url.search = new URLSearchParams({
    client_key: env("TIKTOK_CLIENT_KEY"),
    response_type: "code",
    scope: SCOPES.join(","),
    redirect_uri: env("TIKTOK_REDIRECT_URI"),
    state,
  }).toString();
  return url.toString();
}

async function oauth<T>(path: string, params: Record<string, string>): Promise<T> {
  const response = await fetch(`${API}/oauth/${path}/`, {
    method: "POST",
    body: new URLSearchParams({
      client_key: env("TIKTOK_CLIENT_KEY"),
      client_secret: env("TIKTOK_CLIENT_SECRET"),
      ...params,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => ({}))) as T & { error?: string; error_description?: string };
  if (!response.ok || body.error) {
    const message =
      body.error === "invalid_client"
        ? "TikTok rechazó la aplicación: revisa TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET."
        : body.error_description || `TikTok respondió ${response.status}`;
    throw new TikTokError(message, body.error);
  }
  return body;
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in: number;
  refresh_expires_in: number;
  scope?: string;
};

async function requestTokens(params: Record<string, string>) {
  const data = await oauth<TokenResponse>("token", params);
  if (!data.access_token || !data.refresh_token) throw new TikTokError("TikTok no entregó los tokens.");
  // Las duraciones se toman de la respuesta, nunca fijas en el código
  const tokens: Tokens = {
    access: data.access_token,
    refresh: data.refresh_token,
    accessExpires: now() + data.expires_in,
    refreshExpires: now() + data.refresh_expires_in,
  };
  return { tokens, scopes: (data.scope ?? "").split(",") };
}

export const refreshTokens = async (refresh: string) =>
  (await requestTokens({ grant_type: "refresh_token", refresh_token: refresh })).tokens;

export const revokeToken = (access: string) => oauth("revoke", { token: access });

/** Cambia el código por tokens, solo si es la cuenta de DJ BADI y concedió todo. */
export async function authorize(code: string): Promise<{ tokens: Tokens } | { refused: "permisos" | "cuenta" }> {
  const { tokens, scopes } = await requestTokens({
    grant_type: "authorization_code",
    code,
    redirect_uri: env("TIKTOK_REDIRECT_URI"),
  });
  const refused = !SCOPES.every((s) => scopes.includes(s))
    ? "permisos"
    : (await readUser(tokens.access)).username?.toLowerCase() !== HANDLE
      ? "cuenta"
      : null;
  if (!refused) return { tokens };
  await revokeToken(tokens.access).catch(() => {});
  return { refused };
}

/* ---- Display API ---- */

async function api<T>(path: string, access: string, body?: object): Promise<T> {
  const response = await fetch(`${API}/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const result = (await response.json().catch(() => ({}))) as { data?: T; error?: { code?: string; message?: string } };
  // TikTok incluye siempre `error`, con code "ok" cuando todo va bien
  const code = result.error?.code;
  if (response.ok && (!code || code === "ok") && result.data) return result.data;
  if (code === "access_token_invalid") throw new TikTokAuth("renew");
  if (code === "scope_not_authorized" || code === "scope_permission_missed") {
    throw new TikTokError("Faltan permisos: desconecta TikTok y vuelve a conectarlo aceptando todos.", code);
  }
  if (code === "rate_limit_exceeded") {
    throw new TikTokError("Se alcanzó el límite de consultas de TikTok. Intenta más tarde.", code);
  }
  throw new TikTokError(result.error?.message || `TikTok respondió ${response.status}`, code);
}

type User = {
  username?: string;
  follower_count?: number;
  following_count?: number;
  likes_count?: number;
  video_count?: number;
};

const readUser = async (access: string) =>
  (await api<{ user: User }>("user/info/?fields=username,follower_count,following_count,likes_count,video_count", access))
    .user;

type Video = {
  id: string;
  title?: string;
  video_description?: string;
  share_url: string;
  create_time?: number;
  duration?: number;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
};

const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz" });

export async function readTikTok({ detail = false }: ProfileOptions): Promise<Profile> {
  const tokens = await readTokens();
  if (!tokens || tokens.refreshExpires <= now()) throw new TikTokAuth("disconnected");
  if (tokens.accessExpires <= now() + 60) throw new TikTokAuth("renew");

  const user = await readUser(tokens.access);
  if (user.username?.toLowerCase() !== HANDLE) {
    throw new TikTokError(`La cuenta conectada no es @${HANDLE}. Desconéctala y vuelve a autorizar.`);
  }
  if (user.follower_count === undefined) throw new TikTokError("TikTok no entregó las estadísticas de la cuenta.");

  let notice: string | undefined;
  let videos: Video[] = [];
  if (detail) {
    try {
      const fields = "id,title,video_description,share_url,create_time,duration,view_count,like_count,comment_count,share_count";
      videos = (await api<{ videos?: Video[] }>(`video/list/?fields=${fields}`, tokens.access, { max_count: VIDEOS })).videos ?? [];
    } catch (error) {
      if (error instanceof TikTokAuth) throw error;
      notice = `No se pudieron leer los videos: ${error instanceof Error ? error.message : "sin detalle"}`;
    }
  }

  return {
    followers: user.follower_count,
    stats: [
      ["Seguidores", user.follower_count],
      ["Seguidos", user.following_count ?? null],
      ["Me gusta acumulados", user.likes_count ?? null],
      ["Videos publicados", user.video_count ?? null],
    ],
    posts: videos.map((v) => ({
      id: v.id,
      title: (v.title || v.video_description)?.slice(0, 80) || "Video sin título",
      url: v.share_url,
      date: v.create_time ? day.format(new Date(v.create_time * 1000)) : undefined,
      durationSeconds: v.duration,
      views: v.view_count,
      likes: v.like_count,
      comments: v.comment_count,
      shares: v.share_count,
    })),
    notice,
  };
}
