// Berechnung von Tagen, Pausen, Soll/Ist und Saldo – reine Funktionen ohne Speicherzugriff,
// damit dieselbe Logik in der App, im Excel-Export und in den Tests läuft.
import { addDays, eachDay, minutesOfDay, todayKey, weekdayIdx, mondayOf } from './dates.js';
import { holidayName } from './holidays.js';

export const DAY_TYPES = {
  work: 'Arbeit',
  vacation: 'Urlaub',
  sick: 'Krank',
  holiday: 'Feiertag',
};
export const ABSENCE_TYPES = ['vacation', 'sick', 'holiday'];

export const DEFAULT_SETTINGS = {
  name: '',
  targetMinutes: [480, 480, 480, 480, 480, 0, 0], // Mo … So
  breakRules: [
    { afterMin: 360, breakMin: 30 }, // mehr als 6 h → 30 min
    { afterMin: 540, breakMin: 45 }, // mehr als 9 h → 45 min
  ],
  trackingStart: null, // 'YYYY-MM-DD'; leer = Tag des ersten Eintrags
  startBalanceMin: 0, // Überstunden-Übertrag zum Erfassungsbeginn
  askSite: true,
  lastSiteId: null,
  theme: 'system', // system | light | dark
  mariaHimmelfahrt: true,
};

/** Pause nach Regel: größte Regel, deren Schwelle überschritten ist (Anwesenheit > Schwelle). */
export function ruleBreak(spanMin, rules) {
  const sorted = [...(rules || [])].sort((a, b) => b.afterMin - a.afterMin);
  for (const r of sorted) if (spanMin > r.afterMin) return r.breakMin;
  return 0;
}

export function trackingStartOf(settings, entries) {
  if (settings.trackingStart) return settings.trackingStart;
  let min = null;
  for (const e of entries) if (!e.deleted && (!min || e.date < min)) min = e.date;
  return min || todayKey();
}

/** Einträge nach Tag gruppieren */
export function groupByDate(entries) {
  const map = new Map();
  for (const e of entries) {
    if (e.deleted) continue;
    if (!map.has(e.date)) map.set(e.date, []);
    map.get(e.date).push(e);
  }
  for (const list of map.values()) list.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  return map;
}

/**
 * Einen Tag berechnen.
 * ctx: { settings, trackingStart, cutoff ('YYYY-MM-DD', Soll zählt nur bis einschließlich), now }
 */
export function computeDay(key, dayEntries, ctx) {
  const { settings, trackingStart, cutoff, now = Date.now() } = ctx;
  const list = dayEntries || [];
  const sessions = list.filter((e) => e.type === 'work' && e.start != null);
  const absence = [...list].reverse().find((e) => ABSENCE_TYPES.includes(e.type)) || null;
  const hol = holidayName(key, { mariaHimmelfahrt: settings.mariaHimmelfahrt });

  let type = '';
  if (absence) type = absence.type;
  else if (hol) type = 'holiday';
  else if (sessions.length) type = 'work';

  let start = null, end = null, spanMin = 0, workedMin = 0, open = false;
  for (const s of sessions) {
    const e = s.end ?? now;
    if (s.end == null) open = true;
    if (start == null || s.start < start) start = s.start;
    if (end == null || e > end) end = e;
    workedMin += Math.max(0, (e - s.start) / 60000);
  }
  if (sessions.length) spanMin = Math.max(0, (end - start) / 60000);
  const gapMin = Math.max(0, spanMin - workedMin);
  const override = sessions.find((s) => s.breakMin != null)?.breakMin ?? null;
  const auto = ruleBreak(spanMin, settings.breakRules);
  let breakMin = 0, breakSource = 'none';
  if (sessions.length) {
    if (override != null) { breakMin = override; breakSource = 'manual'; }
    else if (gapMin > auto) { breakMin = Math.round(gapMin); breakSource = 'gap'; }
    else { breakMin = auto; breakSource = 'rule'; }
  }
  const netMin = sessions.length ? Math.max(0, Math.floor(spanMin) - breakMin) : 0;

  let targetMin = settings.targetMinutes[weekdayIdx(key)] || 0;
  if (key < trackingStart || (cutoff && key > cutoff) || ABSENCE_TYPES.includes(type)) targetMin = 0;

  // Baustelle des Tages: die mit der meisten Zeit
  const bySite = new Map();
  for (const s of sessions) {
    const k = s.siteId || '';
    bySite.set(k, (bySite.get(k) || 0) + ((s.end ?? now) - s.start));
  }
  let siteId = null, best = -1;
  for (const [k, v] of bySite) if (v > best) { best = v; siteId = k || null; }
  const otherSites = [...bySite.keys()].filter((k) => k && k !== siteId);

  const notes = list.map((e) => e.note).filter(Boolean);
  return {
    date: key, type, holiday: hol, sessions, absence, open,
    start, end, spanMin, gapMin, breakMin, breakSource, netMin,
    targetMin, diffMin: netMin - targetMin,
    siteId, otherSites, note: notes.join('; '),
  };
}

export function makeCtx(settings, entries, opts = {}) {
  return {
    settings,
    trackingStart: trackingStartOf(settings, entries),
    cutoff: opts.cutoff ?? null,
    now: opts.now ?? Date.now(),
  };
}

export function computeRange(fromKey, toKey_, byDate, ctx) {
  return eachDay(fromKey, toKey_).map((k) => computeDay(k, byDate.get(k), ctx));
}

/** Saldo am Ende von untilKey (inklusive): Startsaldo + Summe (Ist − Soll) ab Erfassungsbeginn */
export function balanceUntil(untilKey, byDate, ctx) {
  let bal = ctx.settings.startBalanceMin || 0;
  if (untilKey < ctx.trackingStart) return bal;
  const c = { ...ctx, cutoff: ctx.cutoff && ctx.cutoff < untilKey ? ctx.cutoff : untilKey };
  for (const k of eachDay(ctx.trackingStart, untilKey)) bal += computeDay(k, byDate.get(k), c).diffMin;
  return bal;
}

/** Kennzahlen für den Startbildschirm */
export function homeStats(entries, settings, now = Date.now()) {
  const today = todayKey(now);
  const yesterday = addDays(today, -1);
  const byDate = groupByDate(entries);
  const ctx = makeCtx(settings, entries, { now, cutoff: today });
  const todayDay = computeDay(today, byDate.get(today), ctx);
  const monday = mondayOf(today);
  const week = computeRange(monday, today, byDate, ctx);
  const weekNet = week.reduce((s, d) => s + d.netMin, 0);
  const weekTarget = computeRange(monday, addDays(monday, 6), byDate, { ...ctx, cutoff: null })
    .reduce((s, d) => s + d.targetMin, 0);
  const balanceYesterday = balanceUntil(yesterday, byDate, ctx);
  return {
    today: todayDay,
    weekNet, weekTarget,
    balanceYesterday,
    balanceWithToday: balanceYesterday + todayDay.diffMin,
  };
}

/** Offene Sitzung von einem früheren Tag (vergessenes Check-out) */
export function forgottenCheckout(entries, now = Date.now()) {
  const today = todayKey(now);
  return entries.find((e) => !e.deleted && e.type === 'work' && e.start != null && e.end == null && e.date < today) || null;
}
export function openSession(entries) {
  return entries.find((e) => !e.deleted && e.type === 'work' && e.start != null && e.end == null) || null;
}

export { minutesOfDay };
