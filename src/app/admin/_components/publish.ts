/** En producción cada guardado publica el sitio: se pide confirmación. */
export const confirmPublish = () =>
  !document.querySelector("[data-publish]") ||
  window.confirm("Esto guarda en GitHub y publica el cambio en el sitio. ¿Continuar?");

// Vercel rechaza peticiones de más de 4,5 MB
const LIMIT = 4 * 1024 * 1024;

/** Reduce en el navegador las fotos demasiado pesadas antes de subirlas. */
export async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= LIMIT || !document.querySelector("[data-publish]")) return file;
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  return blob ? new File([blob], file.name, { type: blob.type }) : file;
}
