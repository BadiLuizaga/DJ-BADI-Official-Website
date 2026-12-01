/**
 * Validaciones de los archivos de datos (src/data/*.json).
 * Cada función devuelve la lista de errores; vacía = datos válidos.
 */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isText = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;

function hostOf(v: unknown): string | null {
  if (typeof v !== "string") return null;
  try {
    const url = new URL(v);
    return url.protocol === "https:" ? url.hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

const isHttps = (v: unknown) => hostOf(v) !== null;
const isHostIn = (v: unknown, hosts: string[]) => {
  const h = hostOf(v);
  return h !== null && hosts.includes(h);
};

function textList(v: unknown, label: string, errors: string[]) {
  if (!Array.isArray(v) || v.length === 0) {
    errors.push(`${label}: debe ser una lista con al menos un elemento.`);
    return;
  }
  v.forEach((item, i) => {
    if (!isText(item)) errors.push(`${label} #${i + 1}: no puede estar vacío.`);
  });
}

function uniqueIds(items: unknown[], label: string, errors: string[]) {
  const seen = new Set<string>();
  items.forEach((item) => {
    const id = isObj(item) ? item.id : undefined;
    if (!isText(id)) return;
    if (seen.has(id)) errors.push(`${label}: el id "${id}" está repetido.`);
    seen.add(id);
  });
}

export function validatePerfil(data: unknown): string[] {
  const e: string[] = [];
  if (!isObj(data)) return ["El archivo de perfil debe ser un objeto."];
  for (const k of ["name", "fullName", "profession", "slogan", "location", "biography"]) {
    if (!isText(data[k])) e.push(`${k}: no puede estar vacío.`);
  }
  if (!Number.isInteger(data.since) || (data.since as number) < 1950 || (data.since as number) > 2100) {
    e.push("since: debe ser un año válido.");
  }
  textList(data.genres, "genres", e);

  const social = data.social;
  if (!isObj(social)) e.push("social: faltan las redes.");
  else {
    if (!isHostIn(social.soundcloud, ["soundcloud.com"])) e.push("social.soundcloud: debe ser un enlace https de soundcloud.com.");
    if (!isHostIn(social.youtube, ["youtube.com"])) e.push("social.youtube: debe ser un enlace https de youtube.com.");
    if (!isHostIn(social.spotify, ["open.spotify.com"])) e.push("social.spotify: debe ser un enlace https de open.spotify.com.");
    if (social.instagram !== undefined && !isHostIn(social.instagram, ["instagram.com"])) {
      e.push("social.instagram: debe ser un enlace https de instagram.com.");
    }
  }

  const wa = data.whatsapp;
  if (!isObj(wa)) e.push("whatsapp: faltan los datos.");
  else {
    if (typeof wa.phone !== "string" || !/^\d{8,15}$/.test(wa.phone)) {
      e.push("whatsapp.phone: solo números con código de país, sin + ni espacios (ej. 59172191333).");
    }
    if (!isText(wa.quickMessage)) e.push("whatsapp.quickMessage: no puede estar vacío.");
    if (!isText(wa.directMessage)) e.push("whatsapp.directMessage: no puede estar vacío.");
  }
  return e;
}

export function validateTrayectoria(data: unknown): string[] {
  const e: string[] = [];
  if (!isObj(data)) return ["El archivo de trayectoria debe ser un objeto."];

  const venues = data.venues;
  if (!isObj(venues)) e.push("venues: faltan los escenarios.");
  else {
    textList(venues.clubs, "venues.clubs", e);
    textList(venues.restoBars, "venues.restoBars", e);
    if (!isHttps(venues.restoBarsReference)) e.push("venues.restoBarsReference: debe ser un enlace https.");
  }
  textList(data.events, "events", e);

  if (!Array.isArray(data.collaborations)) e.push("collaborations: debe ser una lista.");
  else {
    data.collaborations.forEach((c, i) => {
      if (!isObj(c)) return e.push(`collaborations #${i + 1}: formato inválido.`);
      if (!isText(c.name)) e.push(`collaborations #${i + 1}: falta el nombre.`);
      if (!isText(c.description)) e.push(`collaborations #${i + 1}: falta la descripción.`);
      if (!isHostIn(c.instagram, ["instagram.com"])) e.push(`collaborations #${i + 1}: el Instagram debe ser un enlace https de instagram.com.`);
    });
  }

  const f = data.featuredEvent;
  if (!isObj(f)) e.push("featuredEvent: falta el evento destacado.");
  else {
    for (const k of ["name", "venue", "location"]) {
      if (!isText(f[k])) e.push(`featuredEvent.${k}: no puede estar vacío.`);
    }
    if (f.url !== null && !isHttps(f.url)) e.push("featuredEvent.url: debe ser un enlace https o estar vacío (null).");
  }
  return e;
}

const TRACK_HOSTS = { soundcloud: ["soundcloud.com"], youtube: ["youtube.com", "youtu.be"] } as const;
const EMBED_HOSTS = { soundcloud: ["w.soundcloud.com"], youtube: ["youtube.com"] } as const;

export function validateMusica(data: unknown): string[] {
  const e: string[] = [];
  if (!isObj(data) || !Array.isArray(data.tracks)) return ["musica: debe tener una lista 'tracks'."];
  uniqueIds(data.tracks, "tracks", e);
  data.tracks.forEach((t, i) => {
    const at = `Track #${i + 1}`;
    if (!isObj(t)) return e.push(`${at}: formato inválido.`);
    if (!isText(t.id) || !/^[a-z0-9-]+$/.test(t.id)) e.push(`${at}: el id solo admite minúsculas, números y guiones.`);
    const kind = t.kind;
    if (kind !== "soundcloud" && kind !== "youtube") {
      e.push(`${at}: 'kind' debe ser soundcloud o youtube.`);
    } else {
      if (!isHostIn(t.url, [...TRACK_HOSTS[kind]])) e.push(`${at}: el enlace público no corresponde a ${kind}.`);
      if (!isHostIn(t.embed, [...EMBED_HOSTS[kind]])) e.push(`${at}: el enlace del reproductor no corresponde a ${kind}.`);
    }
    for (const k of ["number", "title", "subtitle", "playerTitle"]) {
      if (!isText(t[k])) e.push(`${at}: falta '${k}'.`);
    }
    if (typeof t.accent !== "string") e.push(`${at}: 'accent' debe ser texto (puede ir vacío).`);
    if (t.hidden !== undefined && typeof t.hidden !== "boolean") e.push(`${at}: 'hidden' debe ser true o false.`);
    if (!isHttps(t.poster)) e.push(`${at}: la portada debe ser un enlace https.`);
  });
  return e;
}

export function validateGaleria(data: unknown): string[] {
  const e: string[] = [];
  if (!isObj(data) || !Array.isArray(data.items)) return ["galeria: debe tener una lista 'items'."];
  uniqueIds(data.items, "items", e);
  data.items.forEach((it, i) => {
    const at = `Foto #${i + 1}`;
    if (!isObj(it)) return e.push(`${at}: formato inválido.`);
    if (!isText(it.id) || !/^[a-z0-9-]+$/.test(it.id)) e.push(`${at}: el id solo admite minúsculas, números y guiones.`);
    if (!isText(it.src) || !it.src.startsWith("/gallery/") || it.src.includes("..")) {
      e.push(`${at}: la ruta debe estar dentro de /gallery/.`);
    }
    for (const k of ["alt", "title", "location"]) {
      if (!isText(it[k])) e.push(`${at}: falta '${k}'.`);
    }
    if (it.category !== "performances" && it.category !== "events") {
      e.push(`${at}: la categoría debe ser performances o events.`);
    }
    if (it.hidden !== undefined && typeof it.hidden !== "boolean") e.push(`${at}: 'hidden' debe ser true o false.`);
    for (const k of ["width", "height"]) {
      if (!Number.isInteger(it[k]) || (it[k] as number) <= 0) e.push(`${at}: '${k}' debe ser un entero positivo.`);
    }
  });
  return e;
}
