import { ArrowDown, ArrowUpRight, Zap } from "lucide-react";

import { artist } from "@/data/artist";
import PageEffects from "@/components/PageEffects";
import SiteAnalytics from "@/components/SiteAnalytics";
import SiteNavigation from "@/components/SiteNavigation";
import MarqueeBand from "@/components/MarqueeBand";
import TrajectorySection from "@/components/TrajectorySection";
import MusicSection from "@/components/MusicSection";
import GallerySection from "@/components/GallerySection";
import BookingSection from "@/components/BookingSection";
import SiteFooter from "@/components/SiteFooter";

/**
 * Componente de servidor: el contenido estático (Hero, Sobre mí, cinta y
 * cierre) se envía como HTML sin hidratación. Las secciones interactivas
 * son componentes cliente y los efectos viven en <PageEffects />.
 */
export default function Home() {
  return (
    <main className="site">
      <PageEffects />
      <SiteAnalytics />
      <SiteNavigation />

      {/* INICIO / HERO */}
      <section
        className="hero"
        id="top"
      >
        <div className="hero-top hero-anim-1">
          <span>
            <Zap size={14} /> ARTISTA DE MÚSICA URBANA / OPEN FORMAT
          </span>
          <span className="hero-status-pill">
            <span className="pulse-dot" /> DISPONIBLE BOOKING 2026
          </span>
        </div>

        <div className="hero-content">
          <div className="hero-copy hero-anim-2">
            <h1>
              DJ
              <br />
              <span>BADI</span>
            </h1>

            <div className="hero-bottom hero-anim-3">
              <p className="hero-description">
                DJ &amp; Productor Musical desde 2019.
              </p>

              <a href="#music" className="discover">
                DESCUBRE MI MÚSICA <ArrowDown size={17} />
              </a>
            </div>

            <div className="hero-actions hero-anim-4">
              <a href="#contact" className="hero-booking" data-track="booking">
                CONTRATACIONES <ArrowUpRight size={17} />
              </a>
              <a href="#gallery" className="hero-secondary-btn">
                VER GALERÍA
              </a>
            </div>
          </div>

          <div className="visual hero-anim-visual" aria-hidden="true">
            <div className="visual-ring ring-one" />
            <div className="visual-ring ring-two" />
            <div className="visual-ring ring-three" />
            <div className="visual-center">
              <Zap size={52} strokeWidth={1.2} />
            </div>
          </div>
        </div>

        <div className="hero-footer hero-anim-4">
          <span>ARTISTA INDEPENDIENTE</span>
          <span>TECH HOUSE · MÚSICA URBANA</span>
          <span>SCZ — BOLIVIA</span>
        </div>

        <a href="#about" className="scroll-cue" aria-label="Desplazarse a la siguiente sección">
          <span className="scroll-cue-line" />
          <span className="scroll-cue-text">SCROLL</span>
        </a>
      </section>

      {/* CINTA DE IDENTIDAD SONORA */}
      <MarqueeBand />

      {/* ACERCA DE */}
      <section className="about-section reveal-on-scroll" id="about">
        <div className="about-label">
          <span className="about-label-line" />
          <span className="about-label-caption">
            01 / SOBRE MÍ · IDENTIDAD ARTÍSTICA
          </span>
        </div>

        <div
          className="about-photo"
          role="img"
          aria-label="DJ BADI de espaldas, con su camiseta y logo durante una presentación"
        >
          {/* Fondo vivo: capas de luz (solo transform/opacity) fusionadas en
              "overlay"; sobre la silueta oscura del DJ no tienen efecto,
              así que la persona y el logo permanecen estáticos. */}
          <div className="about-photo-fx" aria-hidden="true">
            <span className="about-fx-haze about-fx-haze-a" />
            <span className="about-fx-haze about-fx-haze-b" />
            <span className="about-fx-beam" />
          </div>
          <div className="about-photo-overlay" />
          <span className="about-photo-caption">
            SANTA CRUZ DE LA SIERRA · BOLIVIA
          </span>
        </div>

        <div className="about-content">
          <span className="about-eyebrow">
            <Zap size={14} /> ACERCA DE MÍ
          </span>

          <h2>
            MÁS QUE UN DJ
            <br />
            <span>UNA IDENTIDAD.</span>
          </h2>

          <h3>{artist.fullName}</h3>

          <p>{artist.biography}</p>
          <p>
            Mi propuesta combina versatilidad, lectura del público y una
            selección musical pensada para convertir cada presentación en
            una experiencia.
          </p>

          <div className="about-genres">
            {artist.genres.map((genre) => (
              <span key={genre}>{genre}</span>
            ))}
          </div>

          <div className="about-signature">
            <span>DJ &amp; MUSIC PRODUCER</span>
            <span>EST. {artist.since}</span>
          </div>
        </div>
      </section>

      {/* TRAYECTORIA */}
      <div className="reveal-on-scroll deferred-section">
        <TrajectorySection />
      </div>

      {/* MÚSICA */}
      <div className="reveal-on-scroll deferred-section">
        <MusicSection />
      </div>

      {/* GALERÍA */}
      <div className="reveal-on-scroll deferred-section">
        <GallerySection />
      </div>

      {/* BOOKING / CONTACTO */}
      <div className="reveal-on-scroll deferred-section">
        <BookingSection />
      </div>

      {/* CIERRE / FOOTER */}
      <SiteFooter />
    </main>
  );
}
