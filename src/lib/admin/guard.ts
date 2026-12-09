import { SESSION_COOKIE, readCookie, verifySessionToken } from "./auth";

/**
 * El panel /admin existe en desarrollo (npm run dev) y, en producción, solo si
 * se define ADMIN_ENABLED=true. En ambos casos exige iniciar sesión.
 * Nota: los cambios se guardan en archivos del proyecto, por lo que solo
 * persisten donde el disco es escribible (local), no en Vercel.
 */
const isDev = () => process.env.NODE_ENV === "development";
export const adminEnabled = () => isDev() || process.env.ADMIN_ENABLED === "true";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const hostnameOf = (value: string | null): string | null => {
  if (!value) return null;
  try {
    return new URL(value.includes("://") ? value : `http://${value}`).hostname;
  } catch {
    return null;
  }
};

/**
 * Devuelve una respuesta de error si la petición no debe atenderse; null si es válida.
 * Por defecto exige una sesión de administrador; el inicio de sesión la omite.
 */
export function rejectAdminRequest(
  request: Request,
  { requireSession = true }: { requireSession?: boolean } = {}
): Response | null {
  if (!adminEnabled()) return new Response(null, { status: 404 });

  const host = hostnameOf(request.headers.get("host"));
  if (isDev() && (!host || !LOCAL_HOSTS.has(host))) {
    return Response.json({ error: "El panel solo funciona desde localhost." }, { status: 403 });
  }

  // Evita que otra página abierta en el navegador envíe cambios al panel
  const origin = request.headers.get("origin");
  if (origin) {
    const originHost = hostnameOf(origin);
    const allowed = isDev() ? originHost && LOCAL_HOSTS.has(originHost) : originHost === host;
    if (!allowed) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  }

  // Las peticiones con cuerpo solo se aceptan como JSON o como subida de archivos
  const hasBody = !["GET", "HEAD", "DELETE"].includes(request.method);
  const type = request.headers.get("content-type") ?? "";
  if (hasBody && !type.includes("application/json") && !type.includes("multipart/form-data")) {
    return Response.json({ error: "Tipo de contenido no permitido." }, { status: 415 });
  }

  if (requireSession) {
    const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
    if (!verifySessionToken(token)) {
      return Response.json({ error: "Sesión no válida." }, { status: 401 });
    }
  }
  return null;
}
