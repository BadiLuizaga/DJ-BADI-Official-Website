import "server-only";

import { createSign } from "node:crypto";

import { EVENT_TYPES, type EventType } from "./events";
import { addDays, MIN_DATE, type Range } from "./range";

/** Lectura de GA4 (Data API) con una cuenta de servicio, sin librerías. */
export const GA_ENV = ["GA4_PROPERTY_ID", "GA_CLIENT_EMAIL", "GA_PRIVATE_KEY"];

function config() {
  const property = process.env.GA4_PROPERTY_ID?.trim();
  const email = process.env.GA_CLIENT_EMAIL?.trim();
  // Al pegarla desde el JSON pueden colarse comillas o los saltos de línea como \n
  const key = process.env.GA_PRIVATE_KEY?.trim().replace(/^"|"$/g, "").replace(/\\n/g, "\n").trim();
  return property && email && key ? { property, email, key } : null;
}

/** Fallo con un mensaje apto para el panel (sin credenciales ni respuestas crudas). */
class GaError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

function explain(status: number, detail: string) {
  if (status === 403 && /SERVICE_DISABLED|has not been used|is disabled/.test(detail)) {
    return "Activa «Google Analytics Data API» en el proyecto de Google Cloud de la cuenta de servicio.";
  }
  if (status === 403) return "La cuenta de servicio no tiene acceso: agrégala como Lector en la propiedad de GA4.";
  if (status === 429) return "Se agotó la cuota de consultas de GA4. Intenta más tarde.";
  return `Google Analytics respondió con un error (${status}).`;
}

export type Summary = {
  since: string | null;
  totals: {
    visitors: number;
    activeUsers: number;
    sessions: number;
    pageViews: number;
    whatsapp: number;
    bookingClicks: number;
    bookingSubmits: number;
  };
  daily: { day: string; visitors: number; activeUsers: number; sessions: number; pageViews: number }[];
  interactions: { type: EventType; label: string; total: number }[];
};

export type SummaryResult =
  | { state: "ok"; data: Summary }
  | { state: "unconfigured" }
  | { state: "error"; message: string };

let cached: { token: string; expires: number; email: string } | null = null;

async function accessToken({ email, key }: { email: string; key: string }) {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.email === email && cached.expires > now + 60) return cached.token;
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: email,
    scope: "https://www.googleapis.com/auth/analytics.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(unsigned).sign(key, "base64url");
  } catch {
    throw new GaError("GA_PRIVATE_KEY no es una clave válida: copia completo el campo private_key del JSON.");
  }
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new GaError("Google rechazó la cuenta de servicio: revisa GA_CLIENT_EMAIL y GA_PRIVATE_KEY.");
  }
  const { access_token } = (await response.json()) as { access_token: string };
  cached = { token: access_token, expires: now + 3600, email };
  return access_token;
}

type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Report = { rows?: Row[] };

const toDay = (value: string) => `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
const metrics = (...names: string[]) => names.map((name) => ({ name }));
const value = (row: Row | undefined, i: number) => Number(row?.metricValues?.[i]?.value ?? 0);

const TRAFFIC = ["totalUsers", "activeUsers", "sessions", "screenPageViews"];
const traffic = (row: Row | undefined) => ({
  visitors: value(row, 0),
  activeUsers: value(row, 1),
  sessions: value(row, 2),
  pageViews: value(row, 3),
});

export async function readSummary({ from, to }: Range): Promise<SummaryResult> {
  const settings = config();
  if (!settings) return { state: "unconfigured" };
  try {
    if (!/^\d+$/.test(settings.property)) {
      throw new GaError("GA4_PROPERTY_ID debe ser el número de la propiedad, no el ID de medición «G-…».");
    }
    const token = await accessToken(settings);
    const call = async <T>(method: string, body: unknown) => {
      const response = await fetch(
        `https://analyticsdata.googleapis.com/v1beta/properties/${settings.property}:${method}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!response.ok) {
        throw new GaError(explain(response.status, await response.text()), response.status);
      }
      return (await response.json()) as T;
    };

    const dateRanges = [{ startDate: from, endDate: to }];
    const byDate = [{ dimension: { dimensionName: "date" } }];
    const events = (withLabel: boolean) =>
      call<Report>("runReport", {
        dateRanges,
        dimensions: [{ name: "eventName" }, ...(withLabel ? [{ name: "customEvent:item_label" }] : [])],
        metrics: metrics("eventCount"),
        dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: EVENT_TYPES } } },
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
        limit: 100,
      });

    const [{ reports }, eventReport] = await Promise.all([
      call<{ reports: Report[] }>("batchRunReports", {
        requests: [
          { dateRanges, metrics: metrics(...TRAFFIC) },
          {
            dateRanges,
            dimensions: [{ name: "date" }],
            metrics: metrics(...TRAFFIC),
            orderBys: byDate,
            limit: 400,
          },
          // Primer día con datos, para decir desde cuándo se mide
          {
            dateRanges: [{ startDate: MIN_DATE, endDate: "today" }],
            dimensions: [{ name: "date" }],
            metrics: metrics("sessions"),
            orderBys: byDate,
            limit: 1,
          },
        ],
      }),
      // Sin la dimensión personalizada «item_label», GA4 responde 400: se pide sin etiqueta
      events(true).catch((error) => {
        if (error.status === 400) return events(false);
        throw error;
      }),
    ]);

    const [totalsReport, dailyReport, firstReport] = reports;

    const interactions = (eventReport.rows ?? []).map((row) => {
      const label = row.dimensionValues?.[1]?.value ?? "";
      return {
        type: row.dimensionValues![0].value as EventType,
        label: label === "(not set)" ? "" : label,
        total: value(row, 0),
      };
    });
    const count = (type: EventType) =>
      interactions.filter((i) => i.type === type).reduce((sum, i) => sum + i.total, 0);

    const first = firstReport.rows?.[0]?.dimensionValues?.[0].value;
    const since = first ? toDay(first) : null;

    // GA4 omite los días sin tráfico: se completan a cero solo desde que hay datos
    const daily: Summary["daily"] = [];
    if (since) {
      const rows = new Map((dailyReport.rows ?? []).map((r) => [toDay(r.dimensionValues![0].value), r]));
      for (let day = since > from ? since : from; day <= to; day = addDays(day, 1)) {
        daily.push({ day, ...traffic(rows.get(day)) });
      }
    }

    const totals = totalsReport.rows?.[0];
    return {
      state: "ok",
      data: {
        since,
        totals: {
          ...traffic(totals),
          whatsapp: count("whatsapp_click"),
          bookingClicks: count("booking_click"),
          bookingSubmits: count("booking_submit"),
        },
        daily,
        interactions,
      },
    };
  } catch (error) {
    console.error("Analítica:", error instanceof Error ? error.message : error);
    const message = error instanceof GaError ? error.message : "Google Analytics no respondió. Intenta de nuevo.";
    return { state: "error", message };
  }
}
