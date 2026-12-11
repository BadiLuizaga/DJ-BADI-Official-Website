import SocialPage from "../_components/SocialPage";

export default function AdminTikTokPage() {
  return (
    <SocialPage
      network="TikTok"
      handle="badi_luizaga"
      url="https://www.tiktok.com/@badi_luizaga"
      metrics={["Seguidores", "Crecimiento", "Me gusta", "Videos publicados"]}
      steps={[
        "Crear una app en TikTok for Developers.",
        "Solicitar el permiso user.info.stats y pasar la revisión de TikTok.",
        "Autorizar la cuenta desde el panel.",
        "Configurar la base de datos para guardar el historial diario.",
      ]}
    />
  );
}
