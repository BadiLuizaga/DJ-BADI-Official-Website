import {
  SESSION_COOKIE,
  SESSION_SECONDS,
  checkCredentials,
  clearFailures,
  clientKey,
  createSessionToken,
  getAdminConfig,
  isRateLimited,
  recordFailure,
  sessionCookieOptions,
} from "@/lib/admin/auth";
import { rejectAdminRequest } from "@/lib/admin/guard";

const GENERIC_ERROR = "Credenciales incorrectas.";

export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request, { requireSession: false });
  if (rejected) return rejected;

  if (!getAdminConfig()) {
    return Response.json({ error: "El acceso no está configurado." }, { status: 503 });
  }

  const key = clientKey(request);
  if (isRateLimited(key)) {
    return Response.json(
      { error: "Demasiados intentos. Espera unos minutos." },
      { status: 429 }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: GENERIC_ERROR }, { status: 400 });
  }
  const username = typeof body.username === "string" ? body.username.slice(0, 200) : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!checkCredentials(username, password)) {
    recordFailure(key);
    return Response.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  clearFailures(key);
  const token = createSessionToken();
  if (!token) return Response.json({ error: "El acceso no está configurado." }, { status: 503 });

  const response = Response.json({ ok: true });
  const { httpOnly, sameSite, secure, path } = sessionCookieOptions;
  response.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; Max-Age=${SESSION_SECONDS}; Path=${path}; SameSite=${sameSite}${
      httpOnly ? "; HttpOnly" : ""
    }${secure ? "; Secure" : ""}`
  );
  return response;
}
