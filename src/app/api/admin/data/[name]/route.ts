import { DATASETS, isDatasetName } from "@/lib/admin/datasets";
import { UploadError } from "@/lib/admin/errors";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { readDataset, writeDataset } from "@/lib/admin/storage";

type Ctx = { params: Promise<{ name: string }> };

export async function GET(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  const { name } = await params;
  if (!isDatasetName(name)) return Response.json({ error: "Archivo desconocido." }, { status: 404 });
  return Response.json({ name, data: await readDataset(name) });
}

/** Reemplaza el contenido de un archivo de datos, solo si pasa la validación. */
export async function PUT(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  const { name } = await params;
  if (!isDatasetName(name)) return Response.json({ error: "Archivo desconocido." }, { status: 404 });

  let data: unknown;
  try {
    data = await request.json();
  } catch {
    return Response.json({ error: "El JSON enviado no es válido." }, { status: 400 });
  }

  const errors = DATASETS[name].validate(data);
  if (errors.length > 0) return Response.json({ error: "Datos inválidos.", errors }, { status: 422 });

  try {
    await writeDataset(name, data);
  } catch (error) {
    return Response.json({ error: error instanceof UploadError ? error.message : "No se pudo guardar." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
