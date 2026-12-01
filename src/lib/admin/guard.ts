/**
 * El panel /admin solo existe en desarrollo (npm run dev) y solo responde a
 * peticiones locales. En producción (Vercel) todo esto devuelve 404.
 */
export const adminEnabled = () => process.env.NODE_ENV === "development";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const hostnameOf = (value: string | null): string | null => {
  if (!value) return null;
  try {
    return new URL(value.includes("://") ? value : `http://${value}`).hostname;
  } catch {
    return null;
  }
};

/** Devuelve una respuesta de error si la petición no debe atenderse; null si es válida. */
export function rejectAdminRequest(request: Request): Response | null {
  if (!adminEnabled()) return new Response(null, { status: 404 });

  const host = hostnameOf(request.headers.get("host"));
  if (!host || !LOCAL_HOSTS.has(host)) {
    return Response.json({ error: "El panel solo funciona desde localhost." }, { status: 403 });
  }

  // Evita que otra página abierta en el navegador envíe cambios al panel
  const origin = request.headers.get("origin");
  if (origin) {
    const originHost = hostnameOf(origin);
    if (!originHost || !LOCAL_HOSTS.has(originHost)) {
      return Response.json({ error: "Origen no permitido." }, { status: 403 });
    }
  }

  // Las peticiones con cuerpo solo se aceptan como JSON o como subida de archivos
  const hasBody = !["GET", "HEAD", "DELETE"].includes(request.method);
  const type = request.headers.get("content-type") ?? "";
  if (hasBody && !type.includes("application/json") && !type.includes("multipart/form-data")) {
    return Response.json({ error: "Tipo de contenido no permitido." }, { status: 415 });
  }
  return null;
}
