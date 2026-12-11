import SocialPage from "../_components/SocialPage";

export default function AdminInstagramPage() {
  return (
    <SocialPage
      network="Instagram"
      handle="badi._luizaga"
      url="https://www.instagram.com/badi._luizaga/"
      metrics={["Seguidores", "Crecimiento", "Alcance", "Interacciones"]}
      steps={[
        "Confirmar que la cuenta es Profesional (Creador o Empresa).",
        "Crear una app en Meta for Developers y agregar esta cuenta.",
        "Autorizar los permisos de datos básicos e insights.",
        "Configurar la base de datos para guardar el historial diario.",
      ]}
    />
  );
}
