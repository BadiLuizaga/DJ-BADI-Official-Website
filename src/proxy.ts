import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/auth";
import { adminEnabled } from "@/lib/admin/guard";

/**
 * Primera barrera del panel: si no está habilitado (desarrollo, o producción
 * con ADMIN_ENABLED=true), /admin y /api/admin responden 404.
 * Las páginas de /admin además exigen sesión aquí, para que su contenido no
 * viaje en la respuesta; el layout y cada ruta de la API la vuelven a validar.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const allowed =
    adminEnabled() &&
    (!isPage || verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value));
  if (!allowed) return new NextResponse(null, { status: 404 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
