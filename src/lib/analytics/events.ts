/** Tipos de evento; deben coincidir con el check de la tabla analytics_events. */
export const EVENT_TYPES = [
  "pageview",
  "whatsapp_click",
  "booking_click",
  "booking_submit",
  "music_play",
  "video_play",
  "music_link",
  "video_link",
  "social_click",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** Marca local que deja el panel para no contar las visitas del administrador. */
export const NO_TRACK_KEY = "badi_no_track";
