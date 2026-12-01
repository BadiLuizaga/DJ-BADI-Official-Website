import "server-only";

import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { MAX_UPLOAD_BYTES, UploadError } from "./gallery";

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

const OPT_DIR = () => path.join(process.cwd(), "public", "optimized");
const SRC_DIR = () => path.join(process.cwd(), "src");
const refRegex = (slot: string) =>
  new RegExp(`/optimized/${slot}-(?:([0-9a-f]{8})-)?(\\d+)\\.(avif|webp)`, "g");

async function writeAtomic(file: string, content: string | Buffer) {
  const tmp = `${file}.tmp-${process.pid}`;
  await fs.writeFile(tmp, content);
  await fs.rename(tmp, file);
}

/** Versión actual de la imagen (null = nombre original) según style.css. */
export async function currentVersion(slot: SlotName): Promise<string | null | undefined> {
  const css = await fs.readFile(path.join(SRC_DIR(), "styles/style.css"), "utf8");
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
    format = (await sharp(input).metadata()).format;
  } catch {
    throw new UploadError("No se pudo leer la imagen.");
  }
  if (!format || !["jpeg", "png", "webp"].includes(format)) {
    throw new UploadError("Formato no admitido: usa JPG, PNG o WebP.");
  }

  const cfg = SLOTS[slot];
  const version = createHash("sha1").update(input).update(String(Date.now())).digest("hex").slice(0, 8);
  const created: string[] = [];
  try {
    await fs.mkdir(OPT_DIR(), { recursive: true });
    for (const { w, h } of cfg.sizes) {
      const base = sharp(input).rotate().resize({ width: w, height: h, fit: "cover", position: "centre" });
      for (const ext of ["avif", "webp"] as const) {
        const file = path.join(OPT_DIR(), `${slot}-${version}-${w}.${ext}`);
        const buf = await (ext === "avif" ? base.clone().avif({ quality: 50 }) : base.clone().webp({ quality: 80 })).toBuffer();
        await fs.writeFile(file, buf);
        created.push(file);
      }
    }

    // Actualiza las referencias (todas las ocurrencias del slot, con su ancho)
    const updates: Array<[string, string]> = [];
    for (const rel of cfg.refs) {
      const abs = path.join(SRC_DIR(), rel);
      const text = await fs.readFile(abs, "utf8");
      const next = text.replace(refRegex(slot), (_m, _v, width, ext) => `/optimized/${slot}-${version}-${width}.${ext}`);
      updates.push([abs, next]);
    }
    if (!updates[0][1].includes(`${slot}-${version}-`)) {
      throw new UploadError("No se encontró la referencia de la imagen en los estilos; no se cambió nada.");
    }
    for (const [abs, next] of updates) await writeAtomic(abs, next);

    if ("fallbackJpg" in cfg) {
      const jpg = await sharp(input).rotate().resize({ width: 1000, height: 1000, fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
      await writeAtomic(path.join(process.cwd(), "public", cfg.fallbackJpg), jpg);
    }

    // Limpia versiones anteriores de este slot
    const old = new RegExp(`^${slot}-(?:[0-9a-f]{8}-)?\\d+\\.(avif|webp)$`);
    for (const name of await fs.readdir(OPT_DIR())) {
      if (old.test(name) && !name.startsWith(`${slot}-${version}-`)) await fs.rm(path.join(OPT_DIR(), name), { force: true });
    }
    return { version };
  } catch (error) {
    for (const f of created) await fs.rm(f, { force: true });
    throw error;
  }
}
