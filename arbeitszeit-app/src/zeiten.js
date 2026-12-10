// Reine Rechenlogik der Arbeitszeit-App (ohne React, ohne Browser) – dadurch testbar.
// Ein Eintrag: { id, start, end, site, edited }  – start/end in Millisekunden, end = null solange eingecheckt.

export const STORAGE_KEY = 'riedel-arbeitszeit-v1'

export function emptyState() {
  return { version: 1, name: '', lastSite: '', entries: [] }
}

export function parseState(raw) {
  try {
    const s = JSON.parse(raw)
    if (!s || !Array.isArray(s.entries)) return emptyState()
    return {
      ...emptyState(),
      ...s,
      entries: s.entries.filter(e => e && Number.isFinite(e.start) && (e.end === null || Number.isFinite(e.end)))
    }
  } catch {
    return emptyState()
  }
}

let counter = 0
export function newId(now) {
  counter = (counter + 1) % 1000
  return now.toString(36) + '-' + counter.toString(36) + Math.random().toString(36).slice(2, 6)
}

export function openEntry(state) {
  return state.entries.find(e => e.end === null) || null
}

export function checkIn(state, now, site = '') {
  if (openEntry(state)) return state
  const clean = site.trim()
  return {
    ...state,
    lastSite: clean || state.lastSite,
    entries: [...state.entries, { id: newId(now), start: now, end: null, site: clean, edited: false }]
  }
}

export function checkOut(state, now) {
  const open = openEntry(state)
  if (!open) return state
  const end = Math.max(now, open.start)
  return { ...state, entries: state.entries.map(e => (e.id === open.id ? { ...e, end } : e)) }
}

/** Letztes Ausstempeln zurücknehmen (nur der zuletzt beendete Eintrag). */
export function undoCheckOut(state, id) {
  if (openEntry(state)) return state
  return { ...state, entries: state.entries.map(e => (e.id === id ? { ...e, end: null } : e)) }
}

export function updateEntry(state, id, patch) {
  return {
    ...state,
    entries: state.entries.map(e => (e.id === id ? { ...e, ...patch, edited: true } : e))
  }
}

export function deleteEntry(state, id) {
  return { ...state, entries: state.entries.filter(e => e.id !== id) }
}

export function duration(entry, now) {
  const end = entry.end === null ? now : entry.end
  return Math.max(0, end - entry.start)
}

// ---------- Datum ----------
export function dayKey(ms) {
  const d = new Date(ms)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export function startOfDay(ms) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Montag 0:00 der Woche, in der ms liegt. */
export function startOfWeek(ms) {
  const d = new Date(startOfDay(ms))
  const wd = (d.getDay() + 6) % 7 // Mo=0 … So=6
  d.setDate(d.getDate() - wd)
  return d.getTime()
}

/** Kalenderwoche nach ISO 8601. */
export function isoWeek(ms) {
  const d = new Date(startOfDay(ms))
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7))
  const jan4 = new Date(d.getFullYear(), 0, 4)
  return 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7)
}

/** Summe der Zeiten, deren Beginn im Bereich [from, to) liegt. */
export function totalBetween(entries, from, to, now) {
  return entries.filter(e => e.start >= from && e.start < to).reduce((s, e) => s + duration(e, now), 0)
}

export function todayTotal(entries, now) {
  const k = dayKey(now)
  return entries.filter(e => dayKey(e.start) === k).reduce((s, e) => s + duration(e, now), 0)
}

export function weekTotal(entries, now) {
  const from = startOfWeek(now)
  const to = new Date(from)
  to.setDate(to.getDate() + 7)
  return totalBetween(entries, from, to.getTime(), now)
}

/** Einträge nach Tag gruppiert, neueste zuerst. */
export function groupByDay(entries, now) {
  const map = new Map()
  for (const e of [...entries].sort((a, b) => b.start - a.start)) {
    const k = dayKey(e.start)
    if (!map.has(k)) map.set(k, { key: k, date: startOfDay(e.start), entries: [], total: 0 })
    const g = map.get(k)
    g.entries.push(e)
    g.total += duration(e, now)
  }
  for (const g of map.values()) g.entries.reverse() // innerhalb des Tages chronologisch
  return [...map.values()]
}

/** Eingecheckt, aber nicht mehr am selben Tag – vermutlich Ausstempeln vergessen. */
export function isForgotten(entry, now) {
  return !!entry && entry.end === null && dayKey(entry.start) !== dayKey(now)
}

// ---------- Anzeige ----------
export function fmtDuration(ms) {
  const min = Math.floor(ms / 60000)
  return Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0')
}

export function fmtTime(ms) {
  const d = new Date(ms)
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}

export function fmtHours(ms) {
  return (Math.round(ms / 36e3) / 100).toFixed(2).replace('.', ',')
}

// ---------- Export ----------
function csvCell(v) {
  const s = String(v ?? '')
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

/** CSV für Excel (Semikolon, Komma als Dezimalzeichen). */
export function toCSV(state, now) {
  const head = ['Name', 'Datum', 'Beginn', 'Ende', 'Dauer (h:mm)', 'Stunden', 'Baustelle', 'Nachträglich geändert']
  const rows = [...state.entries].sort((a, b) => a.start - b.start).map(e => {
    const d = new Date(e.start)
    return [
      state.name,
      String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(),
      fmtTime(e.start),
      e.end === null ? '' : fmtTime(e.end),
      fmtDuration(duration(e, now)),
      fmtHours(duration(e, now)),
      e.site,
      e.edited ? 'ja' : ''
    ]
  })
  return '﻿' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n'
}

/** Wert für <input type="datetime-local"> */
export function toLocalInput(ms) {
  const d = new Date(ms)
  const p = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes())
}

export function fromLocalInput(v) {
  const t = new Date(v).getTime()
  return Number.isFinite(t) ? t : null
}
