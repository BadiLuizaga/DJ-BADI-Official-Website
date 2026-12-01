import { rejectAdminRequest } from "@/lib/admin/guard";
import { removeImageIfUnused } from "@/lib/admin/gallery";
import { errorResponse, type GalleryRecord } from "@/lib/admin/gallery-route";
import { readDataset, writeDataset } from "@/lib/admin/storage";

type Ctx = { params: Promise<{ id: string }> };

/** Elimina la foto de la lista y borra su archivo si ya nadie lo usa. */
export async function DELETE(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  try {
    const { id } = await params;
    const gallery = (await readDataset("galeria")) as { items: GalleryRecord[] };
    const target = gallery.items.find((item) => item.id === id);
    if (!target) return Response.json({ error: "La foto no existe." }, { status: 404 });

    const items = gallery.items.filter((item) => item.id !== id);
    await writeDataset("galeria", { ...gallery, items });
    await removeImageIfUnused(target.src, items);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
