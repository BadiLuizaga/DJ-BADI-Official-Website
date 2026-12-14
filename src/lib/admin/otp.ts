import "server-only";

import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import { getAdminConfig } from "./auth";

/**
 * Segundo paso del acceso: un código de un solo uso por correo (API de Resend).
 * Se activa al definir RESEND_API_KEY. El código no se guarda en ningún sitio:
 * la cookie lleva un HMAC que solo el servidor puede comprobar.
 *
 * Sin base de datos, el contador de intentos y los códigos usados viven en la
 * memoria de cada instancia; por eso el código tiene 8 dígitos y caduca pronto.
 */
export const OTP_COOKIE = "badi_admin_otp";
export const OTP_SECONDS = 10 * 60;
const MAX_TRIES = 5;
const MAX_SENDS = 3;

const env = (name: string) => process.env[name]?.trim() ?? "";

export function emailCheck() {
  const username = getAdminConfig()?.username ?? "";
  const recipient = env("ADMIN_2FA_EMAIL") || username;
  return {
    enabled: Boolean(env("RESEND_API_KEY")),
    recipient: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient) ? recipient : null,
  };
}

/** "ana.perez@correo.com" → "an•••@correo.com" */
export const maskEmail = (email: string) => email.replace(/^(.{1,2}).*(@.*)$/, "$1•••$2");

const tries = new Map<string, { count: number; expires: number }>();
const used = new Map<string, number>();
let sends: number[] = [];

const prune = (now: number) => {
  for (const [id, entry] of tries) if (entry.expires < now) tries.delete(id);
  for (const [id, expires] of used) if (expires < now) used.delete(id);
};

/** La firma depende de la contraseña: cambiarla anula los códigos pendientes. */
function sign(id: string, expires: number, code: string) {
  const config = getAdminConfig()!;
  return createHmac("sha256", config.secret)
    .update(`otp:${id}:${expires}:${code}:${config.username}:${config.passwordHash}`)
    .digest("hex");
}

/** Genera y envía un código. Devuelve la cookie del intento, o el motivo del fallo. */
export async function sendCode(recipient: string): Promise<{ token: string } | { error: "limit" | "send" }> {
  const now = Date.now();
  sends = sends.filter((t) => t > now - OTP_SECONDS * 1000);
  if (sends.length >= MAX_SENDS) return { error: "limit" };
  sends.push(now);

  const code = String(randomInt(0, 100_000_000)).padStart(8, "0");
  const id = randomBytes(16).toString("hex");
  const expires = now + OTP_SECONDS * 1000;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env("MAIL_FROM") || "DJ BADI <onboarding@resend.dev>",
        to: [recipient],
        subject: "Tu código de acceso al panel de DJ BADI",
        text: `Tu código es ${code}\n\nVence en ${OTP_SECONDS / 60} minutos y solo sirve una vez.\nSi no intentaste entrar, cambia tu contraseña: alguien la conoce.`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Resend respondió ${response.status}`);
  } catch (error) {
    // El código nunca se registra
    console.error("Correo:", error instanceof Error ? error.message : error);
    return { error: "send" };
  }
  return { token: `${id}.${expires}.${sign(id, expires, code)}` };
}

export function verifyCode(token: string | undefined, code: string): "ok" | "wrong" | "expired" {
  const now = Date.now();
  prune(now);
  const [id, expiresRaw, signature] = (token ?? "").split(".");
  const expires = Number(expiresRaw);
  if (!getAdminConfig() || !id || !signature || !Number.isInteger(expires) || expires < now) return "expired";
  if (used.has(id)) return "expired";

  const entry = tries.get(id) ?? { count: 0, expires };
  if (entry.count >= MAX_TRIES) return "expired";
  const expected = Buffer.from(sign(id, expires, code));
  const received = Buffer.from(signature);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    tries.set(id, { count: entry.count + 1, expires });
    return entry.count + 1 >= MAX_TRIES ? "expired" : "wrong";
  }
  used.set(id, expires);
  return "ok";
}
