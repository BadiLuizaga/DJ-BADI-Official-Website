import { DATASETS } from "@/lib/admin/datasets";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { isCategory, newImage, processImage, unusedImage } from "@/lib/admin/gallery";
import { errorResponse, fileFrom, type GalleryRecord } from "@/lib/admin/gallery-route";
import { readDataset, writeDataset } from "@/lib/admin/storage";

type Ctx = { params: Promise<{ id: string }> };

/** Reemplaza la imagen de una foto existente, conservando su título, lugar y posición. */
export async function POST(request: Request, { params }: Ctx) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  try {
    const { id } = await params;
    const gallery = (await readDataset("galeria")) as { items: GalleryRecord[] };
    const target = gallery.items.find((item) => item.id === id);
    if (!target) return Response.json({ error: "La foto no existe." }, { status: 404 });

    const { file } = await fileFrom(request);
    const { data, width, height } = await processImage(Buffer.from(await file.arrayBuffer()));
    const category = isCategory(target.category) ? target.category : "performances";
    const image = newImage(category, target.title, data);

    const items = gallery.items.map((item) =>
      item.id === id ? { ...item, src: image.src, width, height } : item
    );
    const next = { ...gallery, items };
    const errors = DATASETS.galeria.validate(next);
    if (errors.length > 0) return Response.json({ error: "Datos inválidos.", errors }, { status: 422 });
    await writeDataset("galeria", next, [image.change, ...(await unusedImage(target.src, items))]);
    return Response.json({ ok: true, src: image.src, width, height });
  } catch (error) {
    return errorResponse(error);
  }
}
