"use client";

import {
  BarChart3,
  CalendarDays,
  Camera,
  ExternalLink,
  Image as ImageIcon,
  Images,
  LayoutDashboard,
  Menu,
  Music2,
  Settings,
  User,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import type { ContentMode } from "@/lib/admin/repo";
import { NO_TRACK_KEY } from "@/lib/analytics/events";

const GROUPS = [
  {
    label: "Panel",
    items: [
      { href: "/admin", label: "Resumen", Icon: LayoutDashboard },
      { href: "/admin/analitica", label: "Analítica web", Icon: BarChart3 },
      { href: "/admin/instagram", label: "Instagram", Icon: Camera },
      { href: "/admin/tiktok", label: "TikTok", Icon: Video },
    ],
  },
  {
    label: "Contenido",
    items: [
      { href: "/admin/perfil", label: "Perfil", Icon: User },
      { href: "/admin/imagenes", label: "Imágenes principales", Icon: ImageIcon },
      { href: "/admin/trayectoria", label: "Trayectoria", Icon: CalendarDays },
      { href: "/admin/musica", label: "Música", Icon: Music2 },
      { href: "/admin/galeria", label: "Galería", Icon: Images },
    ],
  },
  {
    label: "Sistema",
    items: [{ href: "/admin/configuracion", label: "Configuración", Icon: Settings }],
  },
];

function Nav({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <>
      <p className="admin-brand">
        DJ BADI<span>.</span>
      </p>
      <nav aria-label="Secciones del panel">
        {GROUPS.map((group) => (
          <div key={group.label} className="admin-nav-group">
            <p>{group.label}</p>
            {group.items.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={pathname === href ? "page" : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}

export default function AdminShell({ children, mode }: { children: React.ReactNode; mode: ContentMode }) {
  const pathname = usePathname();

  // Este navegador es del administrador: sus visitas a la landing no se miden
  useEffect(() => localStorage.setItem(NO_TRACK_KEY, "1"), []);
  const drawer = useRef<HTMLDialogElement>(null);
  const current = GROUPS.flatMap((g) => g.items).find((i) => i.href === pathname);
  const close = () => drawer.current?.close();

  return (
    <div className="admin-shell" data-publish={mode === "github" || undefined}>
      <aside className="admin-sidebar">
        <Nav pathname={pathname} />
      </aside>

      {/* <dialog> aporta foco atrapado y cierre con Esc */}
      <dialog
        ref={drawer}
        className="admin-drawer"
        aria-label="Menú"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div>
          <button type="button" className="admin-icon-btn admin-drawer-close" onClick={close} aria-label="Cerrar menú">
            <X size={20} aria-hidden="true" />
          </button>
          <Nav pathname={pathname} onNavigate={close} />
        </div>
      </dialog>

      <div className="admin-body">
        <header className="admin-topbar">
          <button type="button" className="admin-icon-btn admin-menu" onClick={() => drawer.current?.showModal()} aria-label="Abrir menú">
            <Menu size={20} aria-hidden="true" />
          </button>
          <p>{current?.label ?? "Panel"}</p>
          <a className="admin-btn" href="/" target="_blank" rel="noopener">
            Ver sitio <ExternalLink size={15} aria-hidden="true" />
          </a>
        </header>
        <p className="admin-banner" role="note">
          {mode === "github"
            ? "Cada guardado crea un commit en GitHub y publica el sitio. Los cambios tardan unos minutos en verse."
            : mode === "local"
              ? "Los cambios se guardan en este equipo. Para publicarlos, haz commit y push."
              : "Todavía no se puede guardar desde el sitio publicado: falta configurar GitHub. Revisa Configuración."}
        </p>
        {children}
      </div>
    </div>
  );
}
