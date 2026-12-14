/** Periodos del panel de analítica. Fechas como texto AAAA-MM-DD. */

export const PERIODS = [7, 30, 90];
export const DEFAULT_DAYS = 30;
/** Primer día que admite el selector. */
export const MIN_DATE = "2020-01-01";
/** Límite de un rango libre: la gráfica dibuja una columna por día. */
export const MAX_DAYS = 366;
const TIME_ZONE = "America/La_Paz";

export type Range = { from: string; to: string };

export const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());

const time = (day: string) => Date.parse(`${day}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (day: string, amount: number) => iso(time(day) + amount * 86_400_000);
export const countDays = ({ from, to }: Range) => Math.round((time(to) - time(from)) / 86_400_000) + 1;

/** Los últimos `days` días, incluido hoy. */
export const lastDays = (days: number, today = todayISO()): Range => ({ from: addDays(today, 1 - days), to: today });

// El ida y vuelta descarta fechas imposibles como 2026-02-31
const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time(value)) && iso(time(value)) === value;

type Params = { dias?: string | string[]; desde?: string | string[]; hasta?: string | string[] };

/**
 * Interpreta la URL del panel: `?dias=` para un periodo fijo o `?desde=&hasta=`
 * para un rango. Si el rango no es válido devuelve el periodo por defecto y el motivo.
 */
export function parseRange(params: Params, today = todayISO()): { range: Range; preset: number | null; error?: string } {
  const { desde, hasta } = params;
  if (desde !== undefined || hasta !== undefined) {
    const fallback = (error: string) => ({ range: lastDays(DEFAULT_DAYS, today), preset: DEFAULT_DAYS, error });
    if (typeof desde !== "string" || typeof hasta !== "string" || !isDay(desde) || !isDay(hasta)) {
      return fallback("Indica las dos fechas del rango.");
    }
    if (desde > hasta) return fallback("La fecha inicial es posterior a la final.");
    if (desde < MIN_DATE || hasta > today) return fallback("El rango debe estar entre 2020 y hoy.");
    const range = { from: desde, to: hasta };
    if (countDays(range) > MAX_DAYS) return fallback(`El rango puede tener como máximo ${MAX_DAYS} días.`);
    return { range, preset: null };
  }
  const requested = Number(params.dias);
  const preset = PERIODS.includes(requested) ? requested : DEFAULT_DAYS;
  return { range: lastDays(preset, today), preset };
}
