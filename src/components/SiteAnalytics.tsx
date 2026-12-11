"use client";

import { useEffect } from "react";

import { track } from "@/lib/analytics/client";
import type { EventType } from "@/lib/analytics/events";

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
  if (link.getAttribute("href") === "#contact") return ["booking_click"];

  const { hostname } = new URL((link as HTMLAnchorElement).href);
  const matches = (domain: string) => hostname === domain || hostname.endsWith(`.${domain}`);
  if (matches("wa.me")) return ["whatsapp_click"];
  const found = LINK_HOSTS.find(([domain]) => matches(domain));
  return found ? [found[1], found[2]] : null;
}

let pageviewSent = false;

/** Medición de la landing. No dibuja nada. */
export default function SiteAnalytics() {
  useEffect(() => {
    if (!pageviewSent) {
      pageviewSent = true;
      track("pageview");
    }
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
