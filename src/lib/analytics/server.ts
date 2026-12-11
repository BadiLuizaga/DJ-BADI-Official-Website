import "server-only";

import type { EventType } from "./events";

/** Acceso a Supabase solo desde el servidor, con la clave secreta. */
function config() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  return url && key ? { url, key } : null;
}

export const analyticsConfigured = () => config() !== null;

/** Solo se registra en producción, para no mezclar pruebas con datos reales. */
export const analyticsCollecting = () =>
  analyticsConfigured() &&
  (process.env.VERCEL_ENV === "production" || process.env.ANALYTICS_COLLECT === "true");

async function request(path: string, body: unknown) {
  const { url, key } = config()!;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  // Las claves antiguas (JWT service_role) necesitan además Authorization
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Supabase respondió ${response.status}`);
  return response;
}

export async function insertEvent(event: {
  type: EventType;
  label: string | null;
  visitor_id: string;
  session_id: string;
}) {
  await request("analytics_events", event);
}

export type Summary = {
  since: string | null;
  totals: {
    visitors: number;
    sessions: number;
    visits: number;
    whatsapp: number;
    bookingClicks: number;
    bookingSubmits: number;
  };
  daily: { day: string; visits: number; sessions: number; visitors: number }[];
  interactions: { type: EventType; label: string; total: number }[];
};

export type SummaryResult =
  | { state: "ok"; data: Summary }
  | { state: "unconfigured" }
  | { state: "error" };

export async function readSummary(days: number): Promise<SummaryResult> {
  if (!analyticsConfigured()) return { state: "unconfigured" };
  try {
    const response = await request("rpc/analytics_summary", { p_days: days });
    return { state: "ok", data: (await response.json()) as Summary };
  } catch (error) {
    console.error("Analítica:", error instanceof Error ? error.message : error);
    return { state: "error" };
  }
}
