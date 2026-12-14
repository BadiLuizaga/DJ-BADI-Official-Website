import { rejectAdminRequest } from "@/lib/admin/guard";
import { errorResponse, fileFrom } from "@/lib/admin/gallery-route";
import { currentPreview, isSlot, replaceSlotImage, restoreSlotImage } from "@/lib/admin/site-images";

type Ctx = { params: Promise<{ slot: string }> };

/** Sube una imagen principal nueva, o con JSON `{ restore }` vuelve a una versión guardada. */
export async function POST(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;
  try {
    const { slot } = await params;
    if (!isSlot(slot)) return Response.json({ error: "Imagen desconocida." }, { status: 404 });
    if (request.headers.get("content-type")?.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as { restore?: unknown } | null;
      await restoreSlotImage(slot, typeof body?.restore === "string" ? body.restore : "");
    } else {
      const { file } = await fileFrom(request);
      await replaceSlotImage(slot, Buffer.from(await file.arrayBuffer()));
    }
    return Response.json({ ok: true, preview: await currentPreview(slot) });
  } catch (error) {
    return errorResponse(error);
  }
}
