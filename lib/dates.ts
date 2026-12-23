// Dates annoncées au client : jours ouvrés français, livraison estimée et dernier jour pour commander à temps.
// Une date est un jour à minuit UTC : aucun décalage d'heure d'été.

import { PERSO_LEAD_DAYS } from "@/lib/perso";

const DAY = 86_400_000;
export const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
export const plus = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);

// Aujourd'hui, à Paris.
export function today(now = new Date()) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now).split("-").map(Number);
  return day(y, m, d);
}

// Dimanche de Pâques (algorithme de Meeus).
export function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return day(y, Math.floor(n / 31), (n % 31) + 1);
}

function isHoliday(d: Date) {
  const y = d.getUTCFullYear(), key = `${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  if (["1-1", "5-1", "5-8", "7-14", "8-15", "11-1", "11-11", "12-25"].includes(key)) return true;
  return [1, 39, 50].some((n) => plus(easter(y), n).getTime() === d.getTime());
}
const isWorkday = (d: Date) => d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !isHoliday(d);

// Avance (ou recule, n négatif) de n jours ouvrés.
export function workdays(from: Date, n: number) {
  let d = from;
  for (let left = Math.abs(n); left > 0; ) {
    d = plus(d, Math.sign(n));
    if (isWorkday(d)) left--;
  }
  return d;
}

// Transport : deux à trois jours ouvrés une fois le colis parti.
export const SHIP_DAYS = [2, 3] as const;

// Livraison estimée pour une commande passée aujourd'hui.
export const deliveryRange = (from = today(), lead = PERSO_LEAD_DAYS) =>
  [workdays(from, lead + SHIP_DAYS[0]), workdays(from, lead + SHIP_DAYS[1])] as const;

// Dernier jour pour commander et recevoir au plus tard la veille de `date`.
export const orderBefore = (date: Date, lead = PERSO_LEAD_DAYS) => workdays(date, -(lead + SHIP_DAYS[1]));

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...o, timeZone: "UTC" });
const first = (s: string) => s.replace(/(^|\s)1 /, "$11er ");
export const longDay = (d: Date) => first(fmt({ weekday: "long", day: "numeric", month: "long" }).format(d));
export const shortDay = (d: Date) => first(fmt({ day: "numeric", month: "long" }).format(d));

// « entre le 4 et le 5 janvier », « entre le 31 janvier et le 2 février ».
export function rangeText([a, b]: readonly [Date, Date]) {
  if (a.getTime() === b.getTime()) return `le ${shortDay(a)}`;
  const same = a.getUTCMonth() === b.getUTCMonth();
  return `entre le ${same ? (a.getUTCDate() === 1 ? "1er" : a.getUTCDate()) : shortDay(a)} et le ${shortDay(b)}`;
}
