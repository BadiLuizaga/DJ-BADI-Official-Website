import ImagesManager from "./ImagesManager";

export default function AdminImagesPage() {
  return (
    <main className="admin-main">
      <div className="admin-header">
        <h1>Inicio, “Acerca de” y fondo</h1>
        <p>
          Sube una foto nueva y se generan solas las versiones optimizadas. Se
          recorta al centro para respetar la proporción de cada espacio. Para
          publicar, haz commit y push.
        </p>
      </div>
      <ImagesManager />
    </main>
  );
}
