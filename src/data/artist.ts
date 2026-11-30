import perfil from "./perfil.json";
import trayectoria from "./trayectoria.json";

/** Construye un enlace de WhatsApp con mensaje prellenado. */
export const whatsappUrl = (message: string) =>
  `https://wa.me/${perfil.whatsapp.phone}?text=${encodeURIComponent(message)}`;

export const artist = {
  // Datos del perfil: se editan en src/data/perfil.json
  name: perfil.name,
  fullName: perfil.fullName,
  profession: perfil.profession,
  slogan: perfil.slogan,
  location: perfil.location,
  since: perfil.since,
  genres: perfil.genres,
  biography: perfil.biography,
  // Instagram oficial pendiente: agregarlo en perfil.json cuando se confirme.
  social: perfil.social,
  whatsapp: perfil.whatsapp,

  // Trayectoria: se edita en src/data/trayectoria.json
  venues: trayectoria.venues,
  events: trayectoria.events,
  collaborations: trayectoria.collaborations,
  featuredEvent: {
    ...trayectoria.featuredEvent,
    // Si se define un enlace, la tarjeta del evento destacado se vuelve enlace.
    url: (trayectoria.featuredEvent.url ?? undefined) as string | undefined,
  },
};
