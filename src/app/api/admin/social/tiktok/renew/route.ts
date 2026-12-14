import { NextResponse } from "next/server";

import { rejectAdminRequest } from "@/lib/admin/guard";
import { readTokens, refreshTokens, TikTokError, TOKEN_COOKIE, tokenCookie } from "@/lib/social/tiktok";

/** Renueva el token de acceso y guarda el token de renovación nuevo. */
export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  const tokens = await readTokens();
  if (!tokens) return Response.json({ error: "TikTok no está conectado." }, { status: 409 });
  try {
    const response = NextResponse.json({ ok: true });
    response.cookies.set(tokenCookie(await refreshTokens(tokens.refresh)));
    return response;
  } catch (error) {
    console.error("TikTok:", error instanceof Error ? error.message : error);
    // Token revocado o vencido: se olvida para ofrecer conectar de nuevo
    if (error instanceof TikTokError && error.code === "invalid_grant") {
      const response = NextResponse.json({ error: "La autorización venció. Conecta TikTok de nuevo." }, { status: 409 });
      response.cookies.delete(TOKEN_COOKIE);
      return response;
    }
    const message = error instanceof TikTokError ? error.message : "TikTok no respondió.";
    return Response.json({ error: message }, { status: 502 });
  }
}
