import "server-only";

import { createSign } from "node:crypto";

import { EVENT_TYPES, type EventType } from "./events";

/** Lectura de GA4 (Data API) con una cuenta de servicio, sin librerías. */
export const GA_ENV = ["GA4_PROPERTY_ID", "GA_CLIENT_EMAIL", "GA_PRIVATE_KEY"];
const TIME_ZONE = "America/La_Paz";

function config() {
  const property = process.env.GA4_PROPERTY_ID?.trim();
  const email = process.env.GA_CLIENT_EMAIL?.trim();
  const key = process.env.GA_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  return property && /^\d+$/.test(property) && email && key ? { property, email, key } : null;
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
  const signature = createSign("RSA-SHA256").update(unsigned).sign(key, "base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Google rechazó la cuenta de servicio (${response.status})`);
  const { access_token } = (await response.json()) as { access_token: string };
  cached = { token: access_token, expires: now + 3600, email };
  return access_token;
}

type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Report = { rows?: Row[] };

const toDay = (value: string) => `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
const metrics = (...names: string[]) => names.map((name) => ({ name }));
const value = (row: Row | undefined, i: number) => Number(row?.metricValues?.[i]?.value ?? 0);

export async function readSummary(days: number): Promise<SummaryResult> {
  const settings = config();
  if (!settings) return { state: "unconfigured" };
  try {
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
        throw Object.assign(new Error(`GA4 respondió ${response.status}`), { status: response.status });
      }
      return (await response.json()) as T;
    };

    const dateRanges = [{ startDate: `${days - 1}daysAgo`, endDate: "today" }];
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
          { dateRanges, metrics: metrics("totalUsers", "screenPageViews", "sessions") },
          {
            dateRanges,
            dimensions: [{ name: "date" }],
            metrics: metrics("totalUsers", "screenPageViews", "sessions"),
            orderBys: byDate,
          },
          // Primer día con datos, para decir desde cuándo se mide
          {
            dateRanges: [{ startDate: "2020-01-01", endDate: "today" }],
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
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
      const cursor = new Date(`${today}T00:00:00Z`);
      cursor.setUTCDate(cursor.getUTCDate() - (days - 1));
      for (let i = 0; i < days; i++, cursor.setUTCDate(cursor.getUTCDate() + 1)) {
        const day = cursor.toISOString().slice(0, 10);
        if (day < since) continue;
        const row = rows.get(day);
        daily.push({ day, visitors: value(row, 0), visits: value(row, 1), sessions: value(row, 2) });
      }
    }

    const totals = totalsReport.rows?.[0];
    return {
      state: "ok",
      data: {
        since,
        totals: {
          visitors: value(totals, 0),
          visits: value(totals, 1),
          sessions: value(totals, 2),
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
    return { state: "error" };
  }
}
