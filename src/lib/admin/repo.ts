import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

import { UploadError } from "./errors";

/**
 * Dónde se leen y guardan los archivos del sitio:
 *  - "local":    el disco del proyecto (desarrollo).
 *  - "github":   un commit en el repositorio (producción), que Vercel publica.
 *  - "readonly": publicado en Vercel sin GitHub configurado.
 * Con CONTENT_TARGET=github se usa GitHub también en local.
 */
export type ContentMode = "local" | "github" | "readonly";
export type Change = { path: string; content: Buffer | string | null };

function github() {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? "")) return null;
  const configured = process.env.GITHUB_BRANCH?.trim();
  const deployed = process.env.VERCEL_GIT_COMMIT_REF?.trim();
  let branch = configured || deployed || "main";
  // Publicado fuera de Production (Preview): solo la rama desplegada, y jamás main.
  // GITHUB_BRANCH se ignora; sin rama segura el panel queda en solo lectura.
  if (process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "production") {
    if (!deployed || deployed === "main") return null;
    branch = deployed;
  }
  return { token, repo: repo!, branch };
}

export function contentMode(): ContentMode {
  const hosted = process.env.VERCEL === "1";
  if (github() && (hosted || process.env.CONTENT_TARGET === "github")) return "github";
  return hosted ? "readonly" : "local";
}

async function api(route: string, init: RequestInit = {}, raw = false) {
  const { token, repo } = github()!;
  const response = await fetch(`https://api.github.com/repos/${repo}/${route}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "dj-badi-admin",
    },
  });
  if (response.ok || response.status === 404) return response;
  if (response.status === 401 || response.status === 403) {
    throw new UploadError("GitHub rechazó el acceso: revisa GITHUB_TOKEN y sus permisos.");
  }
  if (response.status === 409 || response.status === 422) {
    throw new UploadError("El repositorio cambió mientras guardabas. Recarga y vuelve a intentarlo.");
  }
  throw new UploadError(`GitHub respondió ${response.status}.`);
}

async function json<T>(route: string, body?: unknown, method = "POST"): Promise<T> {
  const response = await api(route, body ? { method, body: JSON.stringify(body) } : {});
  if (!response.ok) throw new UploadError("No se encontró el repositorio o la rama en GitHub.");
  return (await response.json()) as T;
}

const local = (file: string) => path.join(/* turbopackIgnore: true */ process.cwd(), file);
const contents = (file: string) =>
  `contents/${file.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(github()!.branch)}`;

/**
 * Comprueba el acceso real al repositorio y a la rama. La prueba de escritura
 * crea un blob suelto: no genera commit ni cambia ningún archivo.
 */
export async function checkGithub(): Promise<{ ok: boolean; message: string } | null> {
  if (contentMode() !== "github") return null;
  const { repo, branch } = github()!;
  const target = `${repo}, rama ${branch}`;
  try {
    const ref = await api(`git/ref/heads/${branch}`);
    if (!ref.ok) return { ok: false, message: `No se encontró ${target}, o el token no tiene acceso.` };
    await json("git/blobs", { content: "ok", encoding: "utf-8" });
    return { ok: true, message: `Lectura y escritura correctas en ${target}.` };
  } catch (error) {
    const reason = error instanceof UploadError ? error.message : "GitHub no respondió.";
    return { ok: false, message: `${target}: ${reason}` };
  }
}

/** Contenido de un archivo, o null si no existe. */
export async function readRepoFile(file: string): Promise<Buffer | null> {
  if (contentMode() === "github") {
    const response = await api(contents(file), {}, true);
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  }
  return fs.readFile(local(file)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

export async function readRepoText(file: string): Promise<string> {
  const data = await readRepoFile(file);
  if (!data) {
    const source = contentMode() === "github" ? `GitHub (${github()!.repo}, rama ${github()!.branch})` : "el servidor";
    throw new UploadError(`No se encontró ${file} en ${source}.`);
  }
  return data.toString("utf8");
}

export async function listRepoDir(dir: string): Promise<string[]> {
  if (contentMode() === "github") {
    const response = await api(contents(dir));
    return response.ok ? ((await response.json()) as { name: string }[]).map((e) => e.name) : [];
  }
  return fs.readdir(local(dir)).catch(() => []);
}

/** Aplica todos los cambios juntos: en GitHub, como un único commit. */
export async function commitFiles(message: string, changes: Change[]): Promise<void> {
  const mode = contentMode();
  if (mode === "readonly") {
    throw new UploadError("Para guardar desde el sitio publicado configura GITHUB_TOKEN y GITHUB_REPO en Vercel.");
  }

  if (mode === "local") {
    // Primero lo nuevo y al final los borrados, para no dejar referencias rotas
    for (const { path: file, content } of changes) {
      if (content === null) continue;
      const target = local(file);
      const tmp = `${target}.tmp-${process.pid}`;
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(tmp, content);
      await fs.rename(tmp, target).catch(async () => {
        await fs.writeFile(target, content);
        await fs.rm(tmp, { force: true });
      });
    }
    for (const { path: file, content } of changes) {
      if (content === null) await fs.rm(local(file), { force: true });
    }
    return;
  }

  const { branch } = github()!;
  const head = await json<{ object: { sha: string } }>(`git/ref/heads/${branch}`);
  const parent = await json<{ tree: { sha: string } }>(`git/commits/${head.object.sha}`);
  const tree = [];
  for (const { path: file, content } of changes) {
    const sha =
      content === null
        ? null
        : (await json<{ sha: string }>("git/blobs", {
            content: Buffer.from(content).toString("base64"),
            encoding: "base64",
          })).sha;
    tree.push({ path: file, mode: "100644", type: "blob", sha });
  }
  const next = await json<{ sha: string }>("git/trees", { base_tree: parent.tree.sha, tree });
  const commit = await json<{ sha: string }>("git/commits", {
    message,
    tree: next.sha,
    parents: [head.object.sha],
  });
  // Sin forzar: si alguien publicó entretanto, GitHub lo rechaza
  await json(`git/refs/heads/${branch}`, { sha: commit.sha, force: false }, "PATCH");
}
