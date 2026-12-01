import { DATASETS } from "@/lib/admin/datasets";
import { rejectAdminRequest } from "@/lib/admin/guard";
import {
  isCategory,
  processImage,
  removeImageIfUnused,
  saveImage,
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

  let savedSrc: string | null = null;
  try {
    const { form, file } = await fileFrom(request);
    const category = asText(form.get("category"));
    if (!isCategory(category)) throw new UploadError("Elige una categoría válida.");

    const { data, width, height } = await processImage(Buffer.from(await file.arrayBuffer()));
    const gallery = (await readDataset("galeria")) as { items: GalleryRecord[] };

    const title = asText(form.get("title")) || titleFromFilename(file.name) || "FOTO";
    const item: GalleryRecord = {
      id: uniqueId(title, gallery.items.map((i) => i.id)),
      src: (savedSrc = await saveImage(category, title, data)),
      alt: asText(form.get("alt")) || `DJ BADI - ${title}`,
      title,
      category,
      location: asText(form.get("location")) || (category === "events" ? "Evento" : "Presentación en vivo"),
      width,
      height,
    };

    const next = { ...gallery, items: [...gallery.items, item] };
    const errors = DATASETS.galeria.validate(next);
    if (errors.length > 0) {
      await removeImageIfUnused(savedSrc, []);
      return Response.json({ error: "Datos inválidos.", errors }, { status: 422 });
    }
    await writeDataset("galeria", next);
    return Response.json({ ok: true, item });
  } catch (error) {
    if (savedSrc) await removeImageIfUnused(savedSrc, []);
    return errorResponse(error);
  }
}
