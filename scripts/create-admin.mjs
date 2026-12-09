// Genera las variables de entorno del administrador. No guarda nada en disco:
// imprime las líneas para que las pegues en .env.local (y en Vercel si aplica).
//   npm run admin:setup
// La contraseña es libre: cualquier texto no vacío (sin mínimo ni requisitos de formato).
import { randomBytes, scryptSync } from "node:crypto";
import readline from "node:readline";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
const write = rl._writeToOutput;
rl._writeToOutput = (text) => (muted ? (text.includes("\n") ? write.call(rl, text) : undefined) : write.call(rl, text));

const ask = (question, hidden = false) =>
  new Promise((resolve) => {
    rl.question(question, (answer) => {
      muted = false;
      resolve(answer);
    });
    muted = hidden;
  });

const username = (await ask("Usuario administrador (p. ej. tu correo): ")).trim();
const password = await ask("Contraseña: ", true);
const confirm = await ask("Repite la contraseña: ", true);
rl.close();

if (!username) throw new Error("El usuario no puede estar vacío.");
if (password.length === 0) throw new Error("La contraseña no puede estar vacía.");
if (password !== confirm) throw new Error("Las contraseñas no coinciden.");

const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);

console.log("\nCopia estas líneas en .env.local (y en las variables de entorno de Vercel si usas ADMIN_ENABLED):\n");
console.log(`ADMIN_USERNAME=${username}`);
console.log(`ADMIN_PASSWORD_HASH=scrypt:${salt.toString("hex")}:${hash.toString("hex")}`);
console.log(`ADMIN_SESSION_SECRET=${randomBytes(48).toString("hex")}`);
console.log("\nLuego reinicia el servidor.");
