import Link from "next/link";

import ImagesManager from "./ImagesManager";

export default function AdminImagesPage() {
  return (
    <main className="admin-main">
      <Link href="/admin" className="admin-back">
        ← Volver al panel
      </Link>
      <header className="admin-header">
        <span className="admin-kicker">IMÁGENES PRINCIPALES</span>
        <h1>Inicio, “Acerca de” y fondo</h1>
        <p>
          Sube una foto nueva y se generan solas las versiones optimizadas. Se
          recorta al centro para respetar la proporción de cada espacio. Para
          publicar, haz commit y push.
        </p>
      </header>
      <ImagesManager />
    </main>
  );
}
