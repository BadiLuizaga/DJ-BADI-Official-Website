import "server-only";

import { createSessionToken, SESSION_COOKIE, SESSION_SECONDS, sessionCookieOptions } from "./auth";
import { OTP_COOKIE, OTP_SECONDS } from "./otp";

const cookie = (name: string, value: string, maxAge: number, path: string) =>
  `${name}=${value}; Max-Age=${maxAge}; Path=${path}; SameSite=Strict; HttpOnly${sessionCookieOptions.secure ? "; Secure" : ""}`;

const OTP_PATH = "/api/admin/login";

export function startSession(): Response {
  const token = createSessionToken();
  if (!token) return Response.json({ error: "El acceso no está configurado." }, { status: 503 });
  const response = Response.json({ ok: true });
  response.headers.append("Set-Cookie", cookie(SESSION_COOKIE, token, SESSION_SECONDS, "/"));
  return response;
}

export const setOtpCookie = (response: Response, token: string) =>
  response.headers.append("Set-Cookie", cookie(OTP_COOKIE, token, OTP_SECONDS, OTP_PATH));

export const clearOtpCookie = (response: Response) =>
  response.headers.append("Set-Cookie", cookie(OTP_COOKIE, "", 0, OTP_PATH));
