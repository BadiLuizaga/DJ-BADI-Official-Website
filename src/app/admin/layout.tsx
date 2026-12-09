import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/auth";
import { adminEnabled } from "@/lib/admin/guard";
import "./admin.css";

export const metadata: Metadata = {
  title: "Panel · DJ BADI",
  robots: { index: false, follow: false },
};

/**
 * Sin sesión de administrador (o con el panel deshabilitado) esta ruta es un
 * 404: no revela que existe. El acceso se abre desde el logotipo del sitio.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!adminEnabled()) notFound();
  const store = await cookies();
  if (!verifySessionToken(store.get(SESSION_COOKIE)?.value)) notFound();
  return <div className="admin-shell">{children}</div>;
}
