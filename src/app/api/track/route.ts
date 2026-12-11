import { SESSION_COOKIE, readCookie, verifySessionToken } from "@/lib/admin/auth";
import { EVENT_TYPES, type EventType } from "@/lib/analytics/events";
import { analyticsCollecting, insertEvent } from "@/lib/analytics/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i;
const MAX_BODY = 1024;

/* Tope global por minuto, sin guardar nada de quien envía. */
const MAX_PER_MINUTE = 300;
let windowStart = 0;
let windowCount = 0;

const done = (status = 204) => new Response(null, { status });

export async function POST(request: Request) {
  // Solo peticiones de la propia web
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host || URL.parse(origin)?.host !== host) return done(403);

  const text = await request.text();
  if (text.length > MAX_BODY) return done(413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) ?? {};
  } catch {
    return done(400);
  }

  const { type, label, visitorId, sessionId } = body;
  if (
    !EVENT_TYPES.includes(type as EventType) ||
    typeof visitorId !== "string" ||
    !UUID.test(visitorId) ||
    typeof sessionId !== "string" ||
    !UUID.test(sessionId)
  ) {
    return done(400);
  }

  if (!analyticsCollecting()) return done();
  if (BOTS.test(request.headers.get("user-agent") ?? "")) return done();
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (verifySessionToken(token)) return done(); // visitas del administrador

  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    windowCount = 0;
  }
  if (++windowCount > MAX_PER_MINUTE) return done(429);

  try {
    await insertEvent({
      type: type as EventType,
      label: typeof label === "string" ? label.slice(0, 80) : null,
      visitor_id: visitorId,
      session_id: sessionId,
    });
  } catch (error) {
    console.error("Analítica:", error instanceof Error ? error.message : error);
    return done(502);
  }
  return done();
}
