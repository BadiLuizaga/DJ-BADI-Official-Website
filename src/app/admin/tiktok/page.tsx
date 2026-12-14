import SocialPage from "../_components/SocialPage";

const RESULTS: Record<string, { kind: "ok" | "error"; text: string }> = {
  ok: { kind: "ok", text: "TikTok conectado." },
  cancelado: { kind: "error", text: "No se autorizó el acceso a TikTok." },
  permisos: { kind: "error", text: "Faltan permisos: vuelve a conectar y acepta todos." },
  cuenta: { kind: "error", text: "La cuenta autorizada no es @badi_luizaga." },
  estado: { kind: "error", text: "La solicitud venció o no salió de este panel. Vuelve a conectar." },
  error: { kind: "error", text: "TikTok rechazó la conexión. Revisa las credenciales y la URL de redirección." },
};

export default async function AdminTiktokPage({ searchParams }: { searchParams: Promise<{ conexion?: string }> }) {
  const { conexion } = await searchParams;
  return <SocialPage id="tiktok" message={conexion ? RESULTS[conexion] : undefined} />;
}
