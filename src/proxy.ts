import { NextResponse } from "next/server";

/**
 * Segunda barrera del panel: fuera de desarrollo, /admin y /api/admin
 * responden 404 antes de llegar a cualquier ruta.
 */
export function proxy() {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
