import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Autenticación del administrador. Las credenciales NO viven en el código:
 * se configuran con variables de entorno (ver scripts/create-admin.mjs).
 *
 *   ADMIN_USERNAME        usuario (p. ej. un correo)
 *   ADMIN_PASSWORD_HASH   hash scrypt de la contraseña (nunca la contraseña en claro)
 *   ADMIN_SESSION_SECRET  secreto aleatorio (≥ 32 caracteres) para firmar la sesión
 */
export const SESSION_COOKIE = "badi_admin";
export const SESSION_SECONDS = 60 * 60 * 8;

const HASH_PREFIX = "scrypt";

type AdminConfig = { username: string; passwordHash: string; secret: string };

export function getAdminConfig(): AdminConfig | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!username || !passwordHash || !secret || secret.length < 32) return null;
  return { username, passwordHash, secret };
}

const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Formato del hash: scrypt:<sal en hex>:<hash en hex> */
function verifyPassword(password: string, stored: string): boolean {
  const [prefix, saltHex, hashHex] = stored.split(":");
  if (prefix !== HASH_PREFIX || !saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
    return safeEqual(actual, expected);
  } catch {
    return false;
  }
}

// Hash de relleno: se calcula igualmente cuando el usuario no coincide, para
// que el tiempo de respuesta no revele si el usuario existe.
const DUMMY_HASH = `${HASH_PREFIX}:${"00".repeat(16)}:${"00".repeat(64)}`;

export function checkCredentials(username: string, password: string): boolean {
  const config = getAdminConfig();
  if (!config) return false;
  const userOk = safeEqual(digest(username), digest(config.username));
  const passOk = verifyPassword(password, userOk ? config.passwordHash : DUMMY_HASH);
  return userOk && passOk;
}

/** La firma depende del usuario y del hash: cambiar la contraseña cierra las sesiones. */
const sign = (config: AdminConfig, expires: number) =>
  createHmac("sha256", config.secret)
    .update(`${expires}:${config.username}:${digest(config.passwordHash).toString("hex")}`)
    .digest("hex");

export function createSessionToken(): string | null {
  const config = getAdminConfig();
  if (!config) return null;
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${expires}.${sign(config, expires)}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  const config = getAdminConfig();
  if (!config || !token) return false;
  const [expiresRaw, signature] = token.split(".");
  const expires = Number(expiresRaw);
  if (!signature || !Number.isInteger(expires) || expires < Date.now() / 1000) return false;
  return safeEqual(Buffer.from(signature), Buffer.from(sign(config, expires)));
}

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return undefined;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/* Limitador de intentos fallidos por IP (en memoria; mitigación básica). */
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; reset: number }>();

export const clientKey = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

export function isRateLimited(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry || entry.reset < Date.now()) return false;
  return entry.count >= MAX_ATTEMPTS;
}

export function recordFailure(key: string) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) attempts.set(key, { count: 1, reset: now + WINDOW_MS });
  else entry.count += 1;
}

export const clearFailures = (key: string) => void attempts.delete(key);
