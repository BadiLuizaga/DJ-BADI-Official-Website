import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/admin/auth";
import { rejectAdminRequest } from "@/lib/admin/guard";

export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request, { requireSession: false });
  if (rejected) return rejected;

  const response = Response.json({ ok: true });
  const { secure } = sessionCookieOptions;
  response.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Max-Age=0; Path=/; SameSite=Strict; HttpOnly${secure ? "; Secure" : ""}`
  );
  return response;
}
