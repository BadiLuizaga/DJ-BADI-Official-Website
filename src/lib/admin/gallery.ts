import "server-only";

import { randomBytes } from "node:crypto";

import sharp from "sharp";

import { UploadError } from "./errors";
import { readRepoFile, type Change } from "./repo";

export { UploadError };

export const CATEGORIES = ["performances", "events"] as const;
export type Category = (typeof CATEGORIES)[number];

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_SIDE = 2000;
/** Fotos de hasta 120 MP; más allá se rechazan antes de descomprimir. */
export const MAX_PIXELS = 120_000_000;

export const isCategory = (v: unknown): v is Category =>
  typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);

export function slugify(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "foto"
  );
}

/** Id único a partir de un texto: "mi-foto", "mi-foto-2", ... */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const slug = slugify(base);
  if (!used.has(slug)) return slug;
  let n = 2;
  while (used.has(`${slug}-${n}`)) n++;
  return `${slug}-${n}`;
}

/** "mi_foto-final.JPG" → "MI FOTO FINAL" */
export function titleFromFilename(name: string): string {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/** Valida el formato real (no la extensión), corrige la rotación y la reduce a WebP. */
export async function processImage(input: Buffer) {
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

  const { data, info } = await sharp(input, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Prepara la imagen para public/gallery/<categoría>/; se escribe al guardar la galería. */
export function newImage(category: Category, name: string, data: Buffer) {
  const file = `${slugify(name)}-${randomBytes(3).toString("hex")}.webp`;
  const change: Change = { path: `public/gallery/${category}/${file}`, content: data };
  return { src: `/gallery/${category}/${file}`, change };
}

const SAFE_SRC = /^\/gallery\/(performances|events)\/(?!\.)[^/\\]+$/;

/** Borrado del archivo, solo si existe y ninguna foto restante lo usa. */
export async function unusedImage(src: string, remaining: { src: string }[]): Promise<Change[]> {
  if (!SAFE_SRC.test(src) || remaining.some((item) => item.src === src)) return [];
  const path = `public${src}`;
  return (await readRepoFile(path)) ? [{ path, content: null }] : [];
}
