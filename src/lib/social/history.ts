import "server-only";

import { commitFiles, readRepoFile } from "@/lib/admin/repo";

import { NETWORKS, type NetworkId, type Profile } from "./networks";

/** Capturas diarias guardadas en el repositorio. Solo cifras entregadas por las API. */
const FILE = "src/data/social-history.json";

export type Capture = { date: string; followers: number; stats: Record<string, number> };
type History = Record<NetworkId, Capture[]>;

async function readAll(): Promise<History> {
  const data = await readRepoFile(FILE);
  return { instagram: [], tiktok: [], ...(data ? JSON.parse(data.toString("utf8")) : {}) };
}

export const readHistory = async (id: NetworkId) => (await readAll())[id];

/** Guarda (o actualiza) la captura de hoy, en hora de Bolivia. */
export async function saveCapture(id: NetworkId, profile: Profile) {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz" }).format(new Date());
  const stats = Object.fromEntries(profile.stats.filter((s): s is [string, number] => s[1] !== null));
  const history = await readAll();
  history[id] = [...history[id].filter((c) => c.date !== date), { date, followers: profile.followers, stats }].sort(
    (a, b) => a.date.localeCompare(b.date)
  );
  await commitFiles(`Panel: captura de ${NETWORKS[id].name} ${date}`, [
    { path: FILE, content: `${JSON.stringify(history, null, 2)}\n` },
  ]);
}
