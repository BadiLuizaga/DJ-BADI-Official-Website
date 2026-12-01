import "server-only";

import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import sharp from "sharp";

export const CATEGORIES = ["performances", "events"] as const;
export type Category = (typeof CATEGORIES)[number];

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_SIDE = 2000;
const GALLERY_ROOT = path.join(process.cwd(), "public", "gallery");

export class UploadError extends Error {}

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
    format = (await sharp(input).metadata()).format;
  } catch {
    throw new UploadError("No se pudo leer la imagen.");
  }
  if (!format || !["jpeg", "png", "webp"].includes(format)) {
    throw new UploadError("Formato no admitido: usa JPG, PNG o WebP.");
  }

  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Guarda la imagen en public/gallery/<categoría>/ y devuelve su ruta pública. */
export async function saveImage(category: Category, name: string, data: Buffer): Promise<string> {
  const dir = path.join(GALLERY_ROOT, category);
  await fs.mkdir(dir, { recursive: true });
  const file = `${slugify(name)}-${randomBytes(3).toString("hex")}.webp`;
  await fs.writeFile(path.join(dir, file), data);
  return `/gallery/${category}/${file}`;
}

/** Ruta absoluta de una imagen de la galería; null si cae fuera de public/gallery. */
export function resolveGalleryFile(src: string): string | null {
  if (!src.startsWith("/gallery/")) return null;
  const abs = path.resolve(process.cwd(), "public", `.${src}`);
  return abs.startsWith(GALLERY_ROOT + path.sep) ? abs : null;
}

/** Borra el archivo solo si ninguna foto restante lo usa. */
export async function removeImageIfUnused(src: string, remaining: { src: string }[]) {
  if (remaining.some((item) => item.src === src)) return;
  const abs = resolveGalleryFile(src);
  if (abs) await fs.rm(abs, { force: true });
}
