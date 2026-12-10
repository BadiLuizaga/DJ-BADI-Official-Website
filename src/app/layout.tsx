import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";

import { artist } from "@/data/artist";
import "../styles/style.css";
import "../styles/music-section.css";
import "../styles/gallery-section.css";
import "../styles/booking-section.css";
import "../styles/experience.css";
import "../styles/desktop-editorial.css";

/**
 * Dominio definitivo del sitio. Definir NEXT_PUBLIC_SITE_URL
 * (p. ej. en Vercel) cuando el dominio esté confirmado: habilita la URL
 * canónica y las URLs absolutas de Open Graph. Sin él no se declara canónica.
 * En Vercel, si no se define, Next.js usa el dominio de producción del proyecto
 * para las imágenes de Open Graph y Twitter.
 */
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

const title = "DJ BADI | DJ de Música Urbana y Open Format en Santa Cruz";
const description =
  "Sitio oficial de DJ BADI, DJ de música urbana, open format y tech house en Santa Cruz de la Sierra, Bolivia. Clubes, restobares, bodas, quinceaños y eventos privados desde 2019. Booking por WhatsApp.";

export const metadata: Metadata = {
  ...(siteUrl && {
    metadataBase: new URL(siteUrl),
    alternates: { canonical: "/" },
  }),
  title,
  description,
  applicationName: "DJ BADI",
  authors: [{ name: "Anthony Badi Luizaga" }],
  creator: "DJ BADI",
  keywords: [
    "DJ BADI",
    "DJ en Santa Cruz de la Sierra",
    "DJ Bolivia",
    "música urbana",
    "open format",
    "tech house",
    "DJ para eventos",
    "DJ para bodas",
    "DJ para quinceaños",
  ],
  category: "music",
  // Evita que Safari iOS convierta números del formulario en enlaces telefónicos
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: "website",
    locale: "es_BO",
    siteName: "DJ BADI",
    title,
    description,
    ...(siteUrl && { url: siteUrl }),
    // La imagen se toma de app/opengraph-image.jpg (convención de archivos de Next.js)
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#080808",
  colorScheme: "dark",
  // Permite usar env(safe-area-inset-*) en el dock móvil (iPhone)
  viewportFit: "cover",
};

/** Datos estructurados (schema.org) para buscadores. Solo información real del sitio. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: artist.name,
  alternateName: artist.fullName,
  jobTitle: "DJ",
  description: artist.biography,
  knowsAbout: artist.genres,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Santa Cruz de la Sierra",
    addressCountry: "BO",
  },
  sameAs: [artist.social.soundcloud, artist.social.youtube, artist.social.spotify],
  ...(siteUrl && { url: siteUrl }),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Precarga de la imagen del Hero (elemento LCP), con el mismo criterio que el CSS
  preload("/optimized/hero-94e76cc0-1536.avif", {
    as: "image",
    type: "image/avif",
    media: "(min-width: 801px)",
    imageSrcSet: "/optimized/hero-94e76cc0-1536.avif 1x",
    fetchPriority: "high",
  });
  preload("/optimized/hero-94e76cc0-900.avif", {
    as: "image",
    type: "image/avif",
    media: "(max-width: 800px)",
    imageSrcSet: "/optimized/hero-94e76cc0-900.avif 1x, /optimized/hero-94e76cc0-1536.avif 2x",
    fetchPriority: "high",
  });

  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        {children}
      </body>
    </html>
  );
}
