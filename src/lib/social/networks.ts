import "server-only";

import { readInstagram } from "./instagram";
import { readTikTok, TikTokAuth } from "./tiktok";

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
  /** Duración del video (TikTok). */
  durationSeconds?: number;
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
  /** Solo TikTok: falta autorizar la cuenta o renovar el token. */
  | { state: "disconnected" }
  | { state: "renew" }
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
    env: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REDIRECT_URI"],
  },
} as const;

export const isNetwork = (v: unknown): v is NetworkId => v === "instagram" || v === "tiktok";

const configured = (id: NetworkId) => NETWORKS[id].env.every((name) => process.env[name]?.trim());

export async function readProfile(id: NetworkId, options: ProfileOptions = {}): Promise<ProfileResult> {
  if (!configured(id)) return { state: "unconfigured" };
  try {
    return { state: "ok", data: await (id === "instagram" ? readInstagram(options) : readTikTok(options)) };
  } catch (error) {
    if (error instanceof TikTokAuth) return { state: error.reason };
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error(`${NETWORKS[id].name}:`, message);
    return { state: "error", message };
  }
}
