import Link from "next/link";

import GalleryManager from "./GalleryManager";

export default function AdminGalleryPage() {
  return (
    <main className="admin-main">
      <Link href="/admin" className="admin-back">
        ← Volver al panel
      </Link>
      <header className="admin-header">
        <span className="admin-kicker">GALERÍA</span>
        <h1>Fotos de la galería</h1>
        <p>
          Sube, ordena, edita, oculta o elimina fotos. Las imágenes se reducen
          a WebP (máx. 2000 px) y se guardan en <code>public/gallery</code>.
          Para publicar los cambios, haz commit y push.
        </p>
      </header>
      <GalleryManager />
    </main>
  );
}
