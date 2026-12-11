import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/auth";
import { adminEnabled } from "@/lib/admin/guard";
import AdminShell from "./_components/AdminShell";
import "./admin.css";

export const metadata: Metadata = {
  title: "Panel · DJ BADI",
  robots: { index: false, follow: false },
};

// El panel depende de la sesión: se resuelve en cada petición, nunca en el build
// (con Cache Components, sin esto la compilación falla si ADMIN_ENABLED=true).
export const instant = false;

/**
 * Sin sesión de administrador (o con el panel deshabilitado) esta ruta es un
 * 404: no revela que existe. El acceso se abre desde el logotipo del sitio.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await connection(); // lee ADMIN_ENABLED al atender la petición
  if (!adminEnabled()) notFound();
  const store = await cookies();
  if (!verifySessionToken(store.get(SESSION_COOKIE)?.value)) notFound();
  // En Vercel el disco es de solo lectura: se avisa antes de que falle un guardado
  return <AdminShell readOnly={process.env.VERCEL === "1"}>{children}</AdminShell>;
}
