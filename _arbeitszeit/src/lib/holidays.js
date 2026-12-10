// Gesetzliche Feiertage in Bayern.
// Mariä Himmelfahrt (15.08.) gilt nur in Gemeinden mit überwiegend katholischer Bevölkerung
// (z. B. München) – in den Einstellungen abschaltbar. Augsburger Friedensfest wird nicht berücksichtigt.
import { toKey } from './dates.js';

function easterSunday(y) {
  // Anonymer gregorianischer Algorithmus (Meeus/Jones/Butcher)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

const cache = new Map();
/** Map 'YYYY-MM-DD' → Name */
export function bavarianHolidays(year, { mariaHimmelfahrt = true } = {}) {
  const ck = `${year}-${mariaHimmelfahrt}`;
  if (cache.has(ck)) return cache.get(ck);
  const map = new Map();
  const fixed = (m, d, name) => map.set(`${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, name);
  const e = easterSunday(year);
  const rel = (days, name) => { const d = new Date(e); d.setDate(d.getDate() + days); map.set(toKey(d), name); };
  fixed(1, 1, 'Neujahr');
  fixed(1, 6, 'Heilige Drei Könige');
  rel(-2, 'Karfreitag');
  rel(1, 'Ostermontag');
  fixed(5, 1, 'Tag der Arbeit');
  rel(39, 'Christi Himmelfahrt');
  rel(50, 'Pfingstmontag');
  rel(60, 'Fronleichnam');
  if (mariaHimmelfahrt) fixed(8, 15, 'Mariä Himmelfahrt');
  fixed(10, 3, 'Tag der Deutschen Einheit');
  fixed(11, 1, 'Allerheiligen');
  fixed(12, 25, '1. Weihnachtstag');
  fixed(12, 26, '2. Weihnachtstag');
  cache.set(ck, map);
  return map;
}
export function holidayName(key, opts) {
  return bavarianHolidays(Number(key.slice(0, 4)), opts).get(key) || null;
}
