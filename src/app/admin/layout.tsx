import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { adminEnabled } from "@/lib/admin/guard";
import "./admin.css";

export const metadata: Metadata = {
  title: "Panel · DJ BADI",
  robots: { index: false, follow: false },
};

/** El panel solo existe en desarrollo: en producción esta ruta es un 404. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!adminEnabled()) notFound();
  return <div className="admin-shell">{children}</div>;
}
