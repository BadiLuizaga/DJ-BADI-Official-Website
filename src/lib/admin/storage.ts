import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

import { DATASETS, type DatasetName } from "./datasets";

const DATA_DIR = path.join(process.cwd(), "src", "data");
const MAX_BYTES = 200 * 1024;

const filePath = (name: DatasetName) => path.join(DATA_DIR, DATASETS[name].file);

export async function readDataset(name: DatasetName): Promise<unknown> {
  return JSON.parse(await fs.readFile(filePath(name), "utf8"));
}

/** Escribe con el mismo formato del repo (2 espacios + salto final), primero a un temporal. */
export async function writeDataset(name: DatasetName, data: unknown): Promise<void> {
  const text = `${JSON.stringify(data, null, 2)}\n`;
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error("El archivo es demasiado grande.");

  const target = filePath(name);
  const tmp = `${target}.tmp-${process.pid}`;
  await fs.writeFile(tmp, text, "utf8");
  try {
    await fs.rename(tmp, target);
  } catch {
    // Algunos sistemas de archivos no permiten reemplazar: se escribe directo
    await fs.writeFile(target, text, "utf8");
    await fs.rm(tmp, { force: true });
  }
}
