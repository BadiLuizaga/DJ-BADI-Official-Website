import { randomBytes } from "node:crypto";

import { connection, NextResponse } from "next/server";

import { rejectAdminRequest } from "@/lib/admin/guard";
import { NETWORKS } from "@/lib/social/networks";
import { authorizeUrl, seal, STATE_COOKIE, STATE_PATH } from "@/lib/social/tiktok";

/** Envía al administrador a TikTok para autorizar la cuenta. */
export async function GET(request: Request) {
  await connection(); // sin esto, el build deja la respuesta fija (404)
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;
  if (!NETWORKS.tiktok.env.every((name) => process.env[name]?.trim())) {
    return Response.json({ error: "Faltan las variables de TikTok." }, { status: 503 });
  }

  const state = randomBytes(16).toString("hex");
  const response = NextResponse.redirect(authorizeUrl(state));
  // Lax (no Strict): tiene que volver con la redirección desde tiktok.com
  response.cookies.set(STATE_COOKIE, seal({ state, expires: Date.now() + 600_000 }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: STATE_PATH,
    maxAge: 600,
  });
  return response;
}
