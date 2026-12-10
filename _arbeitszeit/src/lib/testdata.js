// Testdaten-Generator: drei volle Kalendermonate vor dem aktuellen Monat (Zeitraum für den
// Excel-Test) und zusätzlich der laufende Monat bis gestern, damit der Saldo in der App stimmt.
// Erzeugt typische Baustellentage plus Sonderfälle zum Prüfen des Excel-Exports:
// Urlaub, Krankheit, Tage über 10 h, geteilter Tag (Lücke = Pause), manuelle Pause,
// Samstagsarbeit und Arbeit an einem Feiertag (falls einer auf einen Werktag fällt).
import { addDays, eachDay, isWeekend, timeOnDay, monthStart, todayKey, weekdayIdx } from './dates.js';
import { holidayName } from './holidays.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export const TEST_SITES = [
  { id: 'test-site-1', name: 'BV Schulzentrum Freising', active: true, test: true },
  { id: 'test-site-2', name: 'BV Wohnanlage Taufkirchen', active: true, test: true },
  { id: 'test-site-3', name: 'BV Tiefgarage Erding', active: true, test: true },
];

export function testDataRange(now = Date.now()) {
  const first = monthStart(todayKey(now));
  const to = addDays(first, -1);
  // drei Monate zurück
  let from = first;
  for (let i = 0; i < 3; i++) from = monthStart(addDays(from, -1));
  return { from, to };
}

export function generateTestData({ now = Date.now(), seed = 42, mariaHimmelfahrt = true } = {}) {
  const { from, to } = testDataRange(now);
  const until = addDays(todayKey(now), -1);
  const r = rng(seed);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const entries = [];
  let n = 0;
  const id = () => `test-${String(++n).padStart(4, '0')}`;
  const work = (date, startMin, endMin, siteId, extra = {}) => {
    entries.push({
      id: id(), date, type: 'work', siteId,
      start: timeOnDay(date, hm(startMin)), end: timeOnDay(date, hm(endMin)),
      breakMin: null, note: '', test: true, createdAt: now, updatedAt: now, ...extra,
    });
  };
  const absence = (date, type, note = '') => entries.push({
    id: id(), date, type, siteId: null, start: null, end: null, breakMin: null, note, test: true, createdAt: now, updatedAt: now,
  });

  const days = eachDay(from, until);
  const workdays = days.filter((d) => !isWeekend(d) && !holidayName(d, { mariaHimmelfahrt }));
  // Feste Sonderfälle, gleichmäßig verteilt
  const vacation = new Set(workdays.slice(14, 19)); // eine Woche Urlaub
  const sick = new Set(workdays.slice(40, 42));
  const long = new Set([workdays[3], workdays[25], workdays[50]]);
  const split = workdays[8];
  const manualBreak = workdays[30];
  const saturday = days.find((d) => weekdayIdx(d) === 5 && d > workdays[20]);

  let site = TEST_SITES[0].id;
  for (const d of days) {
    if (d === saturday) { work(d, 7 * 60, 12 * 60 + 15, site, { note: 'Samstagseinsatz Betonage' }); continue; }
    if (holidayName(d, { mariaHimmelfahrt })) {
      if (!isWeekend(d) && r() < 0.5) work(d, 7 * 60, 11 * 60, site, { note: 'Notdienst am Feiertag' });
      continue;
    }
    if (isWeekend(d)) continue;
    if (vacation.has(d)) { absence(d, 'vacation'); continue; }
    if (sick.has(d)) { absence(d, 'sick', d === [...sick][0] ? 'AU-Bescheinigung liegt vor' : ''); continue; }
    if (weekdayIdx(d) === 0 && r() < 0.35) site = pick(TEST_SITES).id; // Baustellenwechsel meist zum Wochenanfang
    const start = 6 * 60 + 15 + Math.floor(r() * 4) * 15 + Math.floor(r() * 3) * 5; // 06:15–07:20
    if (long.has(d)) { work(d, 6 * 60, 17 * 60 + 15 + Math.floor(r() * 3) * 15, site, { note: 'Betonage, lange Schicht' }); continue; }
    if (d === split) {
      work(d, 6 * 60 + 30, 11 * 60 + 30, site);
      work(d, 12 * 60 + 30, 16 * 60, TEST_SITES[2].id, { note: 'Nachmittag andere Baustelle' });
      continue;
    }
    const fri = weekdayIdx(d) === 4;
    const len = fri ? 7 * 60 + Math.floor(r() * 4) * 15 : 8 * 60 + 30 + Math.floor(r() * 7) * 15; // inkl. Pause
    work(d, start, start + len, site, d === manualBreak ? { breakMin: 60, note: 'Längere Mittagspause (Arzttermin)' } : {});
  }
  return { from, to, sites: TEST_SITES, entries };
}
