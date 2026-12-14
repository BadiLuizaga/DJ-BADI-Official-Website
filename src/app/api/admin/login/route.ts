import {
  checkCredentials,
  clearFailures,
  clientKey,
  getAdminConfig,
  isRateLimited,
  recordFailure,
} from "@/lib/admin/auth";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { emailCheck, maskEmail, sendCode } from "@/lib/admin/otp";
import { setOtpCookie, startSession } from "@/lib/admin/session";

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
  const password = typeof body.password === "string" ? body.password.slice(0, 1024) : "";

  if (!checkCredentials(username, password)) {
    recordFailure(key);
    return Response.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  const email = emailCheck();
  if (!email.enabled) {
    clearFailures(key);
    return startSession();
  }
  // Con la verificación activada no se entra sin ella, aunque algo falle
  if (!email.recipient) {
    return Response.json({ error: "Falta un correo válido para enviar el código." }, { status: 503 });
  }
  const sent = await sendCode(email.recipient);
  if ("error" in sent) {
    return sent.error === "limit"
      ? Response.json({ error: "Se enviaron demasiados códigos. Espera unos minutos." }, { status: 429 })
      : Response.json({ error: "No se pudo enviar el código por correo." }, { status: 502 });
  }
  const response = Response.json({ step: "code", email: maskEmail(email.recipient) });
  setOtpCookie(response, sent.token);
  return response;
}
