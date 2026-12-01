import type { NextConfig } from "next";

const ONE_YEAR = 60 * 60 * 24 * 365;
const ONE_WEEK = 60 * 60 * 24 * 7;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  images: {
    // AVIF primero (más ligero) y WebP como respaldo para la galería
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: ONE_YEAR,
  },

  experimental: {
    // Sitio de una sola página: el CSS llega con el HTML y no bloquea el render
    inlineCss: true,
    // El panel administrativo sube fotos de hasta 25 MB; el proxy las debe poder leer completas
    proxyClientMaxBodySize: "30mb",
  },

  async headers() {
    // Si dos reglas fijan la misma cabecera, prevalece la última:
    // la regla específica de /optimized va después de la genérica.
    return [
      {
        source: "/:file(.*\\.(?:jpg|jpeg|png|webp|avif|svg))",
        headers: [
          {
            key: "Cache-Control",
            value: `public, max-age=${ONE_WEEK}, stale-while-revalidate=${ONE_WEEK}`,
          },
        ],
      },
      {
        // Variantes optimizadas: si cambian, se generan con otro nombre
        source: "/optimized/:path*",
        headers: [
          { key: "Cache-Control", value: `public, max-age=${ONE_YEAR}, immutable` },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
