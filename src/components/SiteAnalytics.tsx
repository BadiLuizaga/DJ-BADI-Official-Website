"use client";

import { useEffect } from "react";

import { track } from "@/lib/analytics/client";
import { NO_TRACK_KEY, type EventType } from "@/lib/analytics/events";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

const LINK_HOSTS: [string, EventType, string][] = [
  ["soundcloud.com", "music_link", "SoundCloud"],
  ["spotify.com", "music_link", "Spotify"],
  ["youtube.com", "video_link", "YouTube"],
  ["youtu.be", "video_link", "YouTube"],
  ["instagram.com", "social_click", "Instagram"],
  ["tiktok.com", "social_click", "TikTok"],
  ["facebook.com", "social_click", "Facebook"],
];

function classify(target: Element): [EventType, string?] | null {
  const facade = target.closest(".embed-facade");
  if (facade) {
    const title = facade.getAttribute("aria-label")?.split(": ").slice(1).join(": ");
    const video = facade.classList.contains("embed-facade-youtube");
    return [video ? "video_play" : "music_play", title];
  }

  const link = target.closest("a[href]");
  if (!link) return null;
  // Solo los botones de reserva (marcados con data-track), no cualquier enlace a #contact:
  // la sección CONTACTO del menú, del índice lateral y del dock móvil no cuentan.
  if (link.closest("[data-track='booking']")) return ["booking_click"];

  const { hostname } = new URL((link as HTMLAnchorElement).href);
  const matches = (domain: string) => hostname === domain || hostname.endsWith(`.${domain}`);
  if (matches("wa.me")) return ["whatsapp_click"];
  const found = LINK_HOSTS.find(([domain]) => matches(domain));
  return found ? [found[1], found[2]] : null;
}

/** Carga GA4 solo en el sitio publicado, y nunca en el navegador del administrador. */
function loadAnalytics() {
  if (!GA_ID || window.gtag || process.env.NODE_ENV !== "production") return;
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return;
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  try {
    if (localStorage.getItem(NO_TRACK_KEY)) return;
  } catch {
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js espera el objeto `arguments`, no un array
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.append(script);
}

/** Medición de la landing. No dibuja nada. */
export default function SiteAnalytics() {
  useEffect(() => {
    loadAnalytics();
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const found = classify(event.target);
      if (found) track(...found);
    };
    // En captura: React puede desmontar el botón antes de que el evento burbujee
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
