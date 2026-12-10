// Datums- und Zeithilfen. Ein Tag wird überall als Schlüssel 'YYYY-MM-DD' (lokale Zeit) geführt,
// Zeitpunkte als Millisekunden (Date.now()). Anzeige: TT.MM.JJJJ und 24-h-Zeit.

export const WD_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const MONTH_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const pad = (n) => String(n).padStart(2, '0');

export function toKey(d) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function todayKey(now = Date.now()) { return toKey(new Date(now)); }
export function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
/** 0 = Montag … 6 = Sonntag */
export function weekdayIdx(key) { return (parseKey(key).getDay() + 6) % 7; }
export function isWeekend(key) { return weekdayIdx(key) >= 5; }

/** ISO-Kalenderwoche */
export function isoWeek(key) {
  const d = parseKey(key);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
export function mondayOf(key) { return addDays(key, -weekdayIdx(key)); }
export function daysInMonth(y, m /* 1-12 */) { return new Date(y, m, 0).getDate(); }
export function monthStart(key) { return key.slice(0, 8) + '01'; }
export function monthEnd(key) {
  const [y, m] = key.split('-').map(Number);
  return `${y}-${pad(m)}-${pad(daysInMonth(y, m))}`;
}
export function eachDay(fromKey, toKey_) {
  const out = [];
  for (let k = fromKey; k <= toKey_; k = addDays(k, 1)) out.push(k);
  return out;
}
/** Liste der Monate als {y, m} zwischen zwei Tagen (inklusive) */
export function eachMonth(fromKey, toKey_) {
  const out = [];
  let [y, m] = fromKey.split('-').map(Number);
  const [y2, m2] = toKey_.split('-').map(Number);
  while (y < y2 || (y === y2 && m <= m2)) {
    out.push({ y, m });
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}
export function monthLabel(y, m) { return `${MONTH_SHORT[m - 1]} ${y}`; }

/** TT.MM.JJJJ */
export function fmtDate(key) {
  if (!key) return '';
  const [y, m, d] = key.split('-');
  return `${d}.${m}.${y}`;
}
export function fmtDateShort(key) {
  const [, m, d] = key.split('-');
  return `${d}.${m}.`;
}
/** HH:MM (24 h) aus Millisekunden */
export function fmtTime(ms) {
  if (ms == null) return '';
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** Minuten → „h:mm“, mit Vorzeichen auf Wunsch */
export function fmtDur(min, signed = false) {
  if (min == null || Number.isNaN(min)) return '–';
  const neg = min < 0;
  const a = Math.round(Math.abs(min));
  const s = `${Math.floor(a / 60)}:${pad(a % 60)}`;
  if (neg) return '−' + s;
  return signed ? (a === 0 ? '±' + s : '+' + s) : s;
}
/** 'HH:MM' + Tag → Millisekunden */
export function timeOnDay(key, hhmm) {
  const [h, mi] = hhmm.split(':').map(Number);
  const d = parseKey(key);
  d.setHours(h, mi, 0, 0);
  return d.getTime();
}
/** Minuten seit Mitternacht eines Zeitpunkts */
export function minutesOfDay(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}
/** Auf volle Minute abrunden (gespeicherte Zeiten haben keine Sekunden) */
export function floorMinute(ms) { return Math.floor(ms / 60000) * 60000; }
