"use client";

import { useEffect } from "react";

/**
 * Efectos de la página (sin renderizar nada). Permite que el Hero, "Sobre mí",
 * la cinta y el cierre se sirvan como HTML estático desde el servidor, sin
 * hidratación: aquí solo se conectan los comportamientos al DOM existente.
 */
export default function PageEffects() {
  // El fondo animado de "Sobre mí" solo se ejecuta mientras está en pantalla
  useEffect(() => {
    const fx = document.querySelector<HTMLElement>(".about-photo-fx");
    if (!fx || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => fx.classList.toggle("is-running", entry.isIntersecting),
      { rootMargin: "100px 0px" }
    );
    observer.observe(fx);
    return () => observer.disconnect();
  }, []);

  // Profundidad sutil del Hero siguiendo el puntero (solo ratón, sin movimiento reducido)
  useEffect(() => {
    const hero = document.getElementById("top");
    if (!hero) return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!finePointer.matches || reduced.matches) return;

    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = hero.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        hero.style.setProperty("--px", x.toFixed(3));
        hero.style.setProperty("--py", y.toFixed(3));
      });
    };
    const onLeave = () => {
      hero.style.setProperty("--px", "0");
      hero.style.setProperty("--py", "0");
    };
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);
    return () => {
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Las secciones son visibles por defecto (CSS); solo se ocultan con JS activo.
  useEffect(() => {
    const elements = document.querySelectorAll(".reveal-on-scroll");
    const revealAll = () =>
      elements.forEach((el) => el.classList.add("is-revealed"));

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      revealAll();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        // threshold 0: también funciona en secciones más altas que la pantalla
        threshold: 0,
        rootMargin: "0px 0px -40px 0px",
      }
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return null;
}
