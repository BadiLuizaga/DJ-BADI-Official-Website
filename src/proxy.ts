import { NextResponse } from "next/server";

/**
 * Primera barrera del panel: si no está habilitado (desarrollo, o producción
 * con ADMIN_ENABLED=true), /admin y /api/admin responden 404.
 * La sesión se valida después, en el layout y en cada ruta de la API.
 */
export function proxy() {
  const enabled = process.env.NODE_ENV === "development" || process.env.ADMIN_ENABLED === "true";
  if (!enabled) return new NextResponse(null, { status: 404 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
