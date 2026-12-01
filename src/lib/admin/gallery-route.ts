import "server-only";

import { UploadError } from "./gallery";

export type GalleryRecord = {
  id: string;
  src: string;
  alt: string;
  title: string;
  category: string;
  location: string;
  width: number;
  height: number;
  hidden?: boolean;
};

export const asText = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function fileFrom(request: Request): Promise<{ form: FormData; file: File }> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new UploadError("No se pudo leer el formulario enviado.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new UploadError("Falta la imagen.");
  return { form, file };
}

export function errorResponse(error: unknown) {
  if (error instanceof UploadError) return Response.json({ error: error.message }, { status: 400 });
  console.error(error);
  return Response.json({ error: "Error interno al procesar la imagen." }, { status: 500 });
}
