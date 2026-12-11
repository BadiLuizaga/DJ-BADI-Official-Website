import { DATASETS } from "@/lib/admin/datasets";
import { rejectAdminRequest } from "@/lib/admin/guard";
import {
  isCategory,
  newImage,
  processImage,
  titleFromFilename,
  uniqueId,
  UploadError,
} from "@/lib/admin/gallery";
import { asText, errorResponse, fileFrom, type GalleryRecord } from "@/lib/admin/gallery-route";
import { readDataset, writeDataset } from "@/lib/admin/storage";

/** Sube una foto nueva y la agrega al final de la galería. */
export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  try {
    const { form, file } = await fileFrom(request);
    const category = asText(form.get("category"));
    if (!isCategory(category)) throw new UploadError("Elige una categoría válida.");

    const { data, width, height } = await processImage(Buffer.from(await file.arrayBuffer()));
    const gallery = (await readDataset("galeria")) as { items: GalleryRecord[] };

    const title = asText(form.get("title")) || titleFromFilename(file.name) || "FOTO";
    const id = uniqueId(title, gallery.items.map((i) => i.id));
    const image = newImage(category, title, data);
    const item: GalleryRecord = {
      id,
      src: image.src,
      alt: asText(form.get("alt")) || `DJ BADI - ${title}`,
      title,
      category,
      location: asText(form.get("location")) || (category === "events" ? "Evento" : "Presentación en vivo"),
      width,
      height,
    };

    const next = { ...gallery, items: [...gallery.items, item] };
    const errors = DATASETS.galeria.validate(next);
    if (errors.length > 0) return Response.json({ error: "Datos inválidos.", errors }, { status: 422 });
    await writeDataset("galeria", next, [image.change]);
    return Response.json({ ok: true, item });
  } catch (error) {
    return errorResponse(error);
  }
}
