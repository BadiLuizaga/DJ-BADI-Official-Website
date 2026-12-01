import {
  validateGaleria,
  validateMusica,
  validatePerfil,
  validateTrayectoria,
} from "./validators";

type Obj = Record<string, unknown>;
const list = (v: unknown) => (Array.isArray(v) ? v : []);

/** Archivos de datos que el panel puede leer y escribir (lista cerrada). */
export const DATASETS = {
  perfil: {
    label: "Perfil",
    file: "perfil.json",
    validate: validatePerfil,
    summarize: (d: Obj) => `${list(d.genres).length} géneros · 3 redes · WhatsApp`,
  },
  trayectoria: {
    label: "Trayectoria",
    file: "trayectoria.json",
    validate: validateTrayectoria,
    summarize: (d: Obj) => {
      const v = (d.venues ?? {}) as Obj;
      return `${list(v.clubs).length} clubes · ${list(v.restoBars).length} restobares · ${list(d.events).length} eventos · ${list(d.collaborations).length} colaboraciones`;
    },
  },
  musica: {
    label: "Música",
    file: "musica.json",
    validate: validateMusica,
    summarize: (d: Obj) => `${list(d.tracks).length} piezas (mixes y videos)`,
  },
  galeria: {
    label: "Galería",
    file: "galeria.json",
    validate: validateGaleria,
    summarize: (d: Obj) => `${list(d.items).length} fotos`,
  },
} as const;

export type DatasetName = keyof typeof DATASETS;

export const isDatasetName = (v: string): v is DatasetName =>
  Object.prototype.hasOwnProperty.call(DATASETS, v);
