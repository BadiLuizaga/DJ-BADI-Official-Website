import GalleryManager from "./GalleryManager";

export default function AdminGalleryPage() {
  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Fotos de la galería</h1>
        <p>
          Sube, ordena, edita, oculta o elimina fotos. Las imágenes se reducen
          a WebP (máx. 2000 px) y se guardan en <code>public/gallery</code>.
          Para publicar los cambios, haz commit y push.
        </p>
      </div>
      <GalleryManager />
    </main>
  );
}
