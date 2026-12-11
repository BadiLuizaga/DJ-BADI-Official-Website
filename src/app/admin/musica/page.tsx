import MusicManager from "./MusicManager";

export default function AdminMusicPage() {
  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Mixes y videos</h1>
        <p>
          Pega el enlace de una pista de SoundCloud o de un video de YouTube y
          se agrega con su portada y reproductor. Luego puedes ajustar los
          textos, ordenar u ocultar. Para publicar, haz commit y push.
        </p>
      </div>
      <MusicManager />
    </main>
  );
}
