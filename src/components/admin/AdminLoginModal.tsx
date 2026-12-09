"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import styles from "./AdminLoginModal.module.css";

/** Modal de acceso privado. Se abre con doble clic sobre el logotipo. */
export default function AdminLoginModal({ onClose }: { onClose: () => void }) {
  const userRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    userRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: data.get("username"), password: data.get("password") }),
      });
      if (res.ok) {
        window.location.assign("/admin");
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(json?.error ?? "No se pudo iniciar sesión.");
    } catch {
      setError("No se pudo conectar. Inténtalo de nuevo.");
    }
    setBusy(false);
  }

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
        onSubmit={submit}
      >
        <h2 id="admin-login-title" className={styles.title}>
          ACCESO
        </h2>
        <label className={styles.field}>
          USUARIO
          <input ref={userRef} name="username" type="text" autoComplete="username" required />
        </label>
        <label className={styles.field}>
          CONTRASEÑA
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <p className={styles.error} role="alert">
          {error}
        </p>
        <div className={styles.actions}>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={styles.primary} disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
