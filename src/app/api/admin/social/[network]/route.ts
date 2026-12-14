import { UploadError } from "@/lib/admin/errors";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { saveCapture } from "@/lib/social/history";
import { isNetwork, readProfile } from "@/lib/social/networks";

type Ctx = { params: Promise<{ network: string }> };

/** Guarda en el historial las cifras actuales, leídas de la API en el servidor. */
export async function POST(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  const { network } = await params;
  if (!isNetwork(network)) return Response.json({ error: "Red desconocida." }, { status: 404 });

  const profile = await readProfile(network);
  if (profile.state !== "ok") {
    return Response.json({ error: "No se pudieron leer las cifras de la cuenta." }, { status: 502 });
  }
  try {
    await saveCapture(network, profile.data);
  } catch (error) {
    return Response.json({ error: error instanceof UploadError ? error.message : "No se pudo guardar." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
