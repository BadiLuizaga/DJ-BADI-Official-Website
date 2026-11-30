import perfil from "./perfil.json";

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

  venues: {
    clubs: [
      "Casa Grande",
      "Savage Club",
      "Gatsby Club",
      "VYN",
      "Burtwon",
      "Bahía Negra",
      "Tarantino",
      "Soho Club",
      "Bamboo Pub",
      "La Mansion RestoBar",
      "Milu",
    ],

    restoBars: [
      "Kaos RestoBar",
      "La Chapultepec Resto",
      "La Tabla RestoBar",
      "Bahiana Resto Bar",
      "Sr. Burger RestoBar",
    ],
  },

  events: [
    "Cumpleaños privados",
    "Fiestas de graduación",
    "Bodas",
    "Quinceaños",
    "Festivales de Halloween",
    "Activaciones de marca",
  ],

  collaborations: [
    {
      name: "Patty Añez",
      instagram: "https://www.instagram.com/pattyanezoficial/",
      description: "Evento privado de cumpleaños.",
    },
    {
      name: "Grupo FLOW",
      instagram: "https://www.instagram.com/flowoficial/",
      description: "Presentaciones compartidas en fiestas de graduación.",
    },
  ],

  featuredEvent: {
    name: "Sabor a Moda 2024",
    venue: "La Chapultepec",
    location: "Boulevard Santa Ana",
    // Enlace oficial pendiente de verificar. Si se define, la tarjeta se vuelve enlace.
    url: undefined as string | undefined,
  },
};
