// Obtiene el token de renovación de TikTok. No guarda nada en disco: lo imprime
// para que lo pegues en las variables de Vercel (y en .env.local si quieres).
//   node scripts/tiktok-token.mjs
// La URL de redirección debe estar registrada en la app de TikTok for Developers.
import { randomBytes } from "node:crypto";
import readline from "node:readline/promises";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const clientKey = (await rl.question("Client key: ")).trim();
const clientSecret = (await rl.question("Client secret: ")).trim();
const redirect = (await rl.question("URL de redirección [https://dj-badi.vercel.app/]: ")).trim() || "https://dj-badi.vercel.app/";
const state = randomBytes(8).toString("hex");

const authorize = new URL("https://www.tiktok.com/v2/auth/authorize/");
authorize.search = new URLSearchParams({
  client_key: clientKey,
  response_type: "code",
  scope: "user.info.basic,user.info.stats,video.list",
  redirect_uri: redirect,
  state,
}).toString();

console.log(`\n1. Abre este enlace con la cuenta @badi_luizaga y autoriza:\n\n${authorize}\n`);
const returned = (await rl.question("2. Pega la dirección completa a la que te redirigió: ")).trim();
rl.close();

const url = new URL(returned);
if (url.searchParams.get("state") !== state) throw new Error("La dirección no corresponde a esta solicitud.");
const code = url.searchParams.get("code");
if (!code) throw new Error("La dirección no incluye ningún código.");

const response = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
  method: "POST",
  body: new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: redirect,
  }),
});
const data = await response.json();
if (!data.refresh_token) throw new Error(data.error_description || `TikTok respondió ${response.status}`);
console.log(`\nTIKTOK_REFRESH_TOKEN=${data.refresh_token}\n`);
