import { DATASETS } from "@/lib/admin/datasets";
import { UploadError } from "@/lib/admin/errors";
import { rejectAdminRequest } from "@/lib/admin/guard";
import { uniqueId } from "@/lib/admin/gallery";
import { fetchOEmbed, nextNumber, parseMusicLink, splitTitle } from "@/lib/admin/music";
import { readDataset, writeDataset } from "@/lib/admin/storage";

type Track = { id: string; number: string; [key: string]: unknown };

/** Agrega una pieza nueva a partir de un enlace de SoundCloud o YouTube. */
export async function POST(request: Request) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;

  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "El JSON enviado no es válido." }, { status: 400 });
  }
  const link = typeof body.url === "string" ? parseMusicLink(body.url) : null;
  if (!link) {
    return Response.json(
      { error: "Pega un enlace https de una pista de SoundCloud o de un video de YouTube." },
      { status: 400 }
    );
  }

  const music = (await readDataset("musica")) as { tracks: Track[] };
  if (music.tracks.some((t) => t.url === link.url)) {
    return Response.json({ error: "Esa pieza ya está en la lista." }, { status: 409 });
  }

  const info = await fetchOEmbed(link);
  const poster = link.poster ?? info?.thumbnail_url;
  if (!poster) {
    return Response.json(
      { error: "No se pudo obtener la portada desde SoundCloud. Revisa que el enlace sea público e inténtalo de nuevo." },
      { status: 502 }
    );
  }

  const rawTitle = info?.title?.trim() || (link.kind === "soundcloud" ? "Nuevo mix" : "Nuevo video");
  const { title, accent } = splitTitle(rawTitle);
  const track = {
    id: uniqueId(rawTitle, music.tracks.map((t) => t.id)),
    kind: link.kind,
    number: nextNumber(music.tracks),
    title,
    accent,
    subtitle: info?.author_name ? `Por ${info.author_name}.` : "Una sesión de DJ BADI.",
    playerTitle: `${rawTitle} en ${link.kind === "soundcloud" ? "SoundCloud" : "YouTube"}`,
    url: link.url,
    embed: link.embed,
    poster,
  };

  const next = { ...music, tracks: [...music.tracks, track] };
  const errors = DATASETS.musica.validate(next);
  if (errors.length > 0) return Response.json({ error: "Datos inválidos.", errors }, { status: 422 });

  try {
    await writeDataset("musica", next);
  } catch (error) {
    return Response.json({ error: error instanceof UploadError ? error.message : "No se pudo guardar." }, { status: 500 });
  }
  return Response.json({ ok: true, track });
}
