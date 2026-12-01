import { rejectAdminRequest } from "@/lib/admin/guard";
import { errorResponse, fileFrom } from "@/lib/admin/gallery-route";
import { currentPreview, isSlot, replaceSlotImage } from "@/lib/admin/site-images";

type Ctx = { params: Promise<{ slot: string }> };

/** Reemplaza una imagen principal (inicio, acerca de o fondo). */
export async function POST(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;
  try {
    const { slot } = await params;
    if (!isSlot(slot)) return Response.json({ error: "Imagen desconocida." }, { status: 404 });
    const { file } = await fileFrom(request);
    await replaceSlotImage(slot, Buffer.from(await file.arrayBuffer()));
    return Response.json({ ok: true, preview: await currentPreview(slot) });
  } catch (error) {
    return errorResponse(error);
  }
}
