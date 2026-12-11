import { NO_TRACK_KEY, type EventType } from "./events";

const VISITOR_KEY = "badi_vid";
const SESSION_KEY = "badi_sid";
const SESSION_IDLE_MS = 30 * 60 * 1000;

/** Envía un evento anónimo. Nunca interrumpe la navegación si algo falla. */
export function track(type: EventType, label?: string) {
  try {
    if (localStorage.getItem(NO_TRACK_KEY)) return;
    if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;

    let visitorId = localStorage.getItem(VISITOR_KEY);
    if (!visitorId) localStorage.setItem(VISITOR_KEY, (visitorId = crypto.randomUUID()));

    // La sesión se renueva con cada evento y caduca tras 30 minutos sin actividad
    const now = Date.now();
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as
      | { id: string; last: number }
      | null;
    const sessionId = saved && now - saved.last < SESSION_IDLE_MS ? saved.id : crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, JSON.stringify({ id: sessionId, last: now }));

    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, label, visitorId, sessionId }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Sin almacenamiento (modo privado estricto): no se mide
  }
}
