// Renueva el token de Instagram antes de que caduque (dura 60 días). No guarda
// nada en disco: imprime el token para que lo pegues en las variables de Vercel.
//   node scripts/instagram-token.mjs
// El token actual debe tener al menos 24 horas y no haber vencido.
import readline from "node:readline/promises";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const current = (await rl.question("Token actual de Instagram: ")).trim();
rl.close();

const url = new URL("https://graph.instagram.com/refresh_access_token");
url.search = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: current }).toString();
const response = await fetch(url);
const data = await response.json();
if (!data.access_token) throw new Error(data.error?.message || `Instagram respondió ${response.status}`);

const expires = new Date(Date.now() + data.expires_in * 1000).toLocaleDateString("es-BO");
console.log(`\nVence el ${expires}\nINSTAGRAM_ACCESS_TOKEN=${data.access_token}\n`);
