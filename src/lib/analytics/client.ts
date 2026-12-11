import type { EventType } from "./events";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Envía un evento a GA4. Si la medición no está cargada, no hace nada. */
export function track(type: EventType, label?: string) {
  window.gtag?.("event", type, label ? { item_label: label.slice(0, 80) } : {});
}
