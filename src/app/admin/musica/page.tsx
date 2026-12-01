import Link from "next/link";

import MusicManager from "./MusicManager";

export default function AdminMusicPage() {
  return (
    <main className="admin-main">
      <Link href="/admin" className="admin-back">
        ← Volver al panel
      </Link>
      <header className="admin-header">
        <span className="admin-kicker">MÚSICA</span>
        <h1>Mixes y videos</h1>
        <p>
          Pega el enlace de una pista de SoundCloud o de un video de YouTube y
          se agrega con su portada y reproductor. Luego puedes ajustar los
          textos, ordenar u ocultar. Para publicar, haz commit y push.
        </p>
      </header>
      <MusicManager />
    </main>
  );
}
