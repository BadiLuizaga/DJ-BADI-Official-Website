import { NextResponse } from "next/server";

import { rejectAdminRequest } from "@/lib/admin/guard";
import { readTokens, revokeToken, TOKEN_COOKIE } from "@/lib/social/tiktok";

/** Revoca el acceso en TikTok (si responde) y borra los tokens de este navegador. */
export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  const tokens = await readTokens();
  if (tokens) await revokeToken(tokens.access).catch(() => {});
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(TOKEN_COOKIE);
  return response;
}
