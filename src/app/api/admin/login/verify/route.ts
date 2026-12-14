import { clearFailures, clientKey, isRateLimited, readCookie, recordFailure } from "@/lib/admin/auth";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { OTP_COOKIE, verifyCode } from "@/lib/admin/otp";
import { clearOtpCookie, startSession } from "@/lib/admin/session";

/** Segundo paso del acceso: comprueba el código enviado por correo. */
export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request, { requireSession: false });
  if (rejected) return rejected;

  const key = clientKey(request);
  if (isRateLimited(key)) {
    return Response.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.replace(/\s/g, "") : "";

  const result = verifyCode(readCookie(request.headers.get("cookie"), OTP_COOKIE), code);
  if (result !== "ok") {
    recordFailure(key);
    return Response.json(
      {
        error: result === "wrong" ? "Código incorrecto." : "El código venció o ya no es válido. Pide uno nuevo.",
        restart: result === "expired",
      },
      { status: 401 }
    );
  }

  clearFailures(key);
  const response = startSession();
  clearOtpCookie(response);
  return response;
}
