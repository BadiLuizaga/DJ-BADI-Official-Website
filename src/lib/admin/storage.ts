import "server-only";

import { DATASETS, type DatasetName } from "./datasets";
import { UploadError } from "./errors";
import { commitFiles, readRepoText, type Change } from "./repo";

const MAX_BYTES = 200 * 1024;

const filePath = (name: DatasetName) => `src/data/${DATASETS[name].file}`;

export async function readDataset(name: DatasetName): Promise<unknown> {
  return JSON.parse(await readRepoText(filePath(name)));
}

/**
 * Escribe con el mismo formato del repo (2 espacios + salto final). `extra`
 * son archivos que deben guardarse en el mismo commit (p. ej. la foto nueva).
 */
export async function writeDataset(name: DatasetName, data: unknown, extra: Change[] = []): Promise<void> {
  const text = `${JSON.stringify(data, null, 2)}\n`;
  if (Buffer.byteLength(text) > MAX_BYTES) throw new UploadError("El archivo es demasiado grande.");
  await commitFiles(`Panel: actualiza ${DATASETS[name].label.toLowerCase()}`, [
    ...extra,
    { path: filePath(name), content: text },
  ]);
}
