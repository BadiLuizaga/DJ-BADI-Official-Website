import { connection } from "next/server";

import { DATASETS, type DatasetName } from "@/lib/admin/datasets";
import { UploadError } from "@/lib/admin/errors";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { readDataset } from "@/lib/admin/storage";

/** Resumen y estado de validez de todos los archivos de datos. */
export async function GET(request: Request) {
  await connection(); // sin esto, el build deja la respuesta fija (404)
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  const datasets = await Promise.all(
    (Object.keys(DATASETS) as DatasetName[]).map(async (name) => {
      const { label, file, validate, summarize } = DATASETS[name];
      try {
        const data = await readDataset(name);
        const errors = validate(data);
        return { name, label, file, summary: summarize(data as Record<string, unknown>), valid: errors.length === 0, errors };
      } catch (error) {
        const reason = error instanceof UploadError ? error.message : "El archivo no es un JSON válido.";
        return { name, label, file, summary: "No se pudo leer el archivo", valid: false, errors: [reason] };
      }
    })
  );
  return Response.json({ datasets });
}
