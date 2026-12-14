import "server-only";

import { createHash } from "node:crypto";

import sharp from "sharp";

import { MAX_PIXELS, MAX_UPLOAD_BYTES, UploadError } from "./gallery";
import { commitFiles, listRepoDir, readRepoText, type Change } from "./repo";

/**
 * Imágenes principales del sitio. Los CSS las llaman por nombre
 * (/optimized/<slot>-<ancho>.avif|webp) y /optimized se cachea un año,
 * así que al cambiarlas se generan con un nombre nuevo (<slot>-<versión>-<ancho>)
 * y se actualizan esas referencias.
 */
export const SLOTS = {
  hero: {
    label: "Foto del inicio",
    sizes: [
      { w: 1536, h: 2047 },
      { w: 900, h: 1199 },
    ],
    previewWidth: 900,
    hint: "Vertical (proporción 3:4)",
    refs: ["styles/style.css", "app/layout.tsx"],
  },
  about: {
    label: "Foto de “Acerca de”",
    sizes: [
      { w: 1536, h: 1024 },
      { w: 960, h: 640 },
    ],
    previewWidth: 960,
    hint: "Horizontal (proporción 3:2)",
    refs: ["styles/style.css"],
  },
  background: {
    label: "Fondo de la página",
    sizes: [{ w: 1000, h: 1000 }],
    previewWidth: 1000,
    hint: "Cuadrada (1:1)",
    refs: ["styles/style.css"],
    fallbackJpg: "badi-background-clean.jpg",
  },
} as const;

export type SlotName = keyof typeof SLOTS;
export const isSlot = (v: unknown): v is SlotName =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(SLOTS, v);

const refRegex = (slot: string) =>
  new RegExp(`/optimized/${slot}-(?:([0-9a-f]{8})-)?(\\d+)\\.(avif|webp)`, "g");

/** Versión actual de la imagen (null = nombre original) según style.css. */
export async function currentVersion(slot: SlotName): Promise<string | null | undefined> {
  const css = await readRepoText("src/styles/style.css");
  const m = refRegex(slot).exec(css);
  return m ? (m[1] ?? null) : undefined;
}

export async function currentPreview(slot: SlotName): Promise<string | null> {
  const v = await currentVersion(slot);
  if (v === undefined) return null;
  return `/optimized/${slot}-${v ? `${v}-` : ""}${SLOTS[slot].previewWidth}.webp`;
}

export async function replaceSlotImage(slot: SlotName, input: Buffer) {
  if (input.length === 0) throw new UploadError("El archivo está vacío.");
  if (input.length > MAX_UPLOAD_BYTES) throw new UploadError("La imagen supera los 25 MB.");
  let format: string | undefined;
  try {
    format = (await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata()).format;
  } catch {
    throw new UploadError("No se pudo leer la imagen.");
  }
  if (!format || !["jpeg", "png", "webp"].includes(format)) {
    throw new UploadError("Formato no admitido: usa JPG, PNG o WebP.");
  }

  const cfg = SLOTS[slot];
  const version = createHash("sha1").update(input).update(String(Date.now())).digest("hex").slice(0, 8);
  // Todo se prepara en memoria y se guarda junto (un solo commit en GitHub).
  // Siempre con nombres nuevos: las versiones anteriores no se tocan.
  const changes: Change[] = [];
  for (const { w, h } of cfg.sizes) {
    const base = sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().resize({ width: w, height: h, fit: "cover", position: "centre" });
    for (const ext of ["avif", "webp"] as const) {
      const content = await (ext === "avif" ? base.clone().avif({ quality: 50 }) : base.clone().webp({ quality: 80 })).toBuffer();
      changes.push({ path: `public/optimized/${slot}-${version}-${w}.${ext}`, content });
    }
  }
  if ("fallbackJpg" in cfg) {
    const jpg = await sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().resize({ width: 1000, height: 1000, fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    changes.push({ path: `public/optimized/${slot}-${version}-1000.jpg`, content: jpg });
  }

  changes.push(...(await pointTo(slot, version, "fallbackJpg" in cfg)));
  await commitFiles(`Panel: cambia ${cfg.label.toLowerCase()}`, changes);
  return { version };
}

/** Cambios en estilos y layout para que el sitio use la versión indicada (null = nombres originales). */
async function pointTo(slot: SlotName, version: string | null, versionedJpg: boolean): Promise<Change[]> {
  const cfg = SLOTS[slot];
  const prefix = `/optimized/${slot}-${version ? `${version}-` : ""}`;
  const changes: Change[] = [];
  for (const [index, rel] of cfg.refs.entries()) {
    const text = await readRepoText(`src/${rel}`);
    let next = text.replace(refRegex(slot), (_m, _v, width, ext) => `${prefix}${width}.${ext}`);
    if (index === 0 && !refRegex(slot).test(text)) {
      throw new UploadError("No se encontró la referencia de la imagen en los estilos; no se cambió nada.");
    }
    if ("fallbackJpg" in cfg) {
      const jpg = new RegExp(`/${cfg.fallbackJpg.replace(".", "\\.")}|/optimized/${slot}-[0-9a-f]{8}-1000\\.jpg`, "g");
      next = next.replace(jpg, versionedJpg ? `${prefix}1000.jpg` : `/${cfg.fallbackJpg}`);
    }
    changes.push({ path: `src/${rel}`, content: next });
  }
  return changes;
}

/** Versiones guardadas de una imagen. "original" son los archivos sin versión. */
export async function savedVersions(slot: SlotName) {
  const current = await currentVersion(slot);
  const width = SLOTS[slot].previewWidth;
  const pattern = new RegExp(`^${slot}-(?:([0-9a-f]{8})-)?${width}\\.webp$`);
  return (await listRepoDir("public/optimized")).flatMap((name) => {
    const match = pattern.exec(name);
    return match ? [{ id: match[1] ?? "original", preview: `/optimized/${name}`, current: (match[1] ?? null) === current }] : [];
  });
}

/** Vuelve a usar una versión guardada. No genera ni borra imágenes. */
export async function restoreSlotImage(slot: SlotName, id: string) {
  if (!(await savedVersions(slot)).some((v) => v.id === id)) {
    throw new UploadError("Esa versión ya no existe.");
  }
  const version = id === "original" ? null : id;
  const jpg = version !== null && (await listRepoDir("public/optimized")).includes(`${slot}-${version}-1000.jpg`);
  await commitFiles(`Panel: restaura ${SLOTS[slot].label.toLowerCase()}`, await pointTo(slot, version, jpg));
}
