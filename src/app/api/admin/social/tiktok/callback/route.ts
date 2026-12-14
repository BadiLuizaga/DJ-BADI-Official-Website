import { connection, NextResponse, type NextRequest } from "next/server";

import { rejectAdminRequest } from "@/lib/admin/guard";
import { authorize, STATE_COOKIE, STATE_PATH, tokenCookie, unseal, type Tokens } from "@/lib/social/tiktok";

/**
 * Regreso desde TikTok. La cookie de sesión es SameSite=Strict y no viaja en una
 * redirección desde otro sitio: la petición se autoriza con la cookie de estado,
 * que solo emite /connect a un administrador con sesión.
 */
export async function GET(request: NextRequest) {
  await connection(); // sin esto, el build deja la respuesta fija (404)
  const rejected = rejectAdminRequest(request, { requireSession: false });
  if (rejected) return rejected;

  const query = request.nextUrl.searchParams;
  const saved = unseal<{ state: string; expires: number }>(request.cookies.get(STATE_COOKIE)?.value);
  const code = query.get("code");

  let outcome: string;
  let tokens: Tokens | null = null;
  if (!saved || saved.expires < Date.now() || query.get("state") !== saved.state) outcome = "estado";
  else if (query.get("error") || !code) outcome = "cancelado";
  else {
    try {
      const result = await authorize(code);
      if ("tokens" in result) tokens = result.tokens;
      outcome = "refused" in result ? result.refused : "ok";
    } catch (error) {
      console.error("TikTok:", error instanceof Error ? error.message : error);
      outcome = "error";
    }
  }

  // Página intermedia: la siguiente navegación sale de nuestro dominio y ya lleva la sesión
  const response = new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/admin/tiktok?conexion=${outcome}"><title>TikTok</title>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } }
  );
  response.cookies.set(STATE_COOKIE, "", { path: STATE_PATH, maxAge: 0 });
  if (tokens) response.cookies.set(tokenCookie(tokens));
  return response;
}
