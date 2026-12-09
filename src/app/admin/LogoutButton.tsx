"use client";

export default function LogoutButton() {
  async function logout() {
    await fetch("/api/admin/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    window.location.assign("/");
  }
  return (
    <button type="button" className="admin-btn" onClick={logout}>
      Cerrar sesión
    </button>
  );
}
