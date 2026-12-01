/**
 * Convierte un enlace de SoundCloud o YouTube en los datos de una pieza de
 * musica.json. Solo se consultan los servicios oficiales de oEmbed.
 */

export type MusicKind = "soundcloud" | "youtube";

export type ParsedLink = {
  kind: MusicKind;
  /** Enlace público limpio (sin parámetros de seguimiento) */
  url: string;
  embed: string;
  /** YouTube: la portada se deduce del id; SoundCloud: se obtiene por oEmbed */
  poster?: string;
};

const SOUNDCLOUD_HOSTS = ["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com"];
const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"];
const VIDEO_ID = /^[\w-]{11}$/;

export function parseMusicLink(input: string): ParsedLink | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const parts = url.pathname.split("/").filter(Boolean);

  if (SOUNDCLOUD_HOSTS.includes(url.hostname)) {
    if (parts.length < 2) return null;
    const clean = `https://soundcloud.com/${parts.join("/")}`;
    const embed =
      `https://w.soundcloud.com/player/?url=${encodeURIComponent(clean)}` +
      "&color=%23ff5a1f&auto_play=false&hide_related=true&show_comments=false" +
      "&show_user=true&show_reposts=false&show_teaser=false&visual=true";
    return { kind: "soundcloud", url: clean, embed };
  }

  let id: string | null = null;
  if (url.hostname === "youtu.be") id = parts[0] ?? null;
  else if (YOUTUBE_HOSTS.includes(url.hostname)) {
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "embed", "live"].includes(parts[0])) id = parts[1] ?? null;
  }
  if (!id || !VIDEO_ID.test(id)) return null;
  return {
    kind: "youtube",
    url: `https://youtu.be/${id}`,
    embed: `https://www.youtube.com/embed/${id}`,
    poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}

export type OEmbed = { title?: string; author_name?: string; thumbnail_url?: string };

/** Consulta oEmbed del servicio oficial (solo con enlaces ya validados). */
export async function fetchOEmbed(
  link: ParsedLink,
  fetchImpl: typeof fetch = fetch
): Promise<OEmbed | null> {
  const endpoint =
    link.kind === "soundcloud"
      ? `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(link.url)}`
      : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link.url)}`;
  try {
    const res = await fetchImpl(endpoint, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return (await res.json()) as OEmbed;
  } catch {
    return null;
  }
}

/** "Ella Quiere Beber" → { title: "ELLA QUIERE", accent: "BEBER" } (el último término resalta). */
export function splitTitle(raw: string): { title: string; accent: string } {
  const words = raw.replace(/\s+/g, " ").trim().toUpperCase().split(" ").filter(Boolean);
  if (words.length < 2) return { title: words[0] ?? "NUEVA PIEZA", accent: "" };
  return { title: words.slice(0, -1).join(" "), accent: words[words.length - 1] };
}

/** Siguiente número correlativo: "001", "002", ... */
export function nextNumber(tracks: { number: string }[]): string {
  const max = tracks.reduce((m, t) => Math.max(m, Number.parseInt(t.number, 10) || 0), 0);
  return String(Math.max(max, tracks.length) + 1).padStart(3, "0");
}
