import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as z from './zeiten.js'

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime() // Dezember 2026

test('Check in und Check out', () => {
  let s = z.emptyState()
  s = z.checkIn(s, at(10, 7), ' Ostermeier ')
  assert.equal(z.openEntry(s).site, 'Ostermeier')
  assert.equal(s.lastSite, 'Ostermeier')
  assert.equal(z.checkIn(s, at(10, 8)), s, 'kein zweites Einchecken')
  s = z.checkOut(s, at(10, 16, 30))
  assert.equal(z.openEntry(s), null)
  assert.equal(z.fmtDuration(z.duration(s.entries[0])), '9:30')
})

test('Rückgängig nach Check out', () => {
  let s = z.checkOut(z.checkIn(z.emptyState(), at(10, 7)), at(10, 12))
  s = z.undoCheckOut(s, s.entries[0].id)
  assert.equal(z.openEntry(s).id, s.entries[0].id)
})

test('Tages- und Wochensumme (Woche ab Montag)', () => {
  let s = z.emptyState()
  s = z.checkOut(z.checkIn(s, at(6, 7)), at(6, 15))   // Sonntag Vorwoche
  s = z.checkOut(z.checkIn(s, at(7, 7)), at(7, 15))   // Montag
  s = z.checkOut(z.checkIn(s, at(10, 7)), at(10, 12)) // Donnerstag
  s = z.checkIn(s, at(10, 13))                         // läuft noch
  const now = at(10, 14)
  assert.equal(z.fmtDuration(z.todayTotal(s.entries, now)), '6:00')
  assert.equal(z.fmtDuration(z.weekTotal(s.entries, now)), '14:00')
  assert.equal(z.isoWeek(now), 50)
  const days = z.groupByDay(s.entries, now)
  assert.equal(days.length, 3)
  assert.equal(days[0].entries.length, 2)
  assert.ok(days[0].entries[0].start < days[0].entries[1].start)
})

test('Vergessenes Auschecken wird erkannt', () => {
  const s = z.checkIn(z.emptyState(), at(9, 7))
  assert.equal(z.isForgotten(z.openEntry(s), at(9, 20)), false)
  assert.equal(z.isForgotten(z.openEntry(s), at(10, 6)), true)
})

test('Bearbeiten markiert den Eintrag', () => {
  let s = z.checkOut(z.checkIn(z.emptyState(), at(10, 7)), at(10, 15))
  s = z.updateEntry(s, s.entries[0].id, { end: at(10, 16) })
  assert.equal(s.entries[0].edited, true)
  assert.equal(z.deleteEntry(s, s.entries[0].id).entries.length, 0)
})

test('CSV für Excel', () => {
  let s = { ...z.emptyState(), name: 'Max "Maxi" Muster' }
  s = z.checkOut(z.checkIn(s, at(10, 7), 'Bau; Nord'), at(10, 15, 45))
  const csv = z.toCSV(s, at(10, 18))
  const lines = csv.replace('﻿', '').trim().split('\r\n')
  assert.equal(lines.length, 2)
  assert.equal(lines[1], '"Max ""Maxi"" Muster";10.12.2026;07:00;15:45;8:45;8,75;"Bau; Nord";')
})

test('Kaputte Speicherdaten führen nicht zum Absturz', () => {
  assert.deepEqual(z.parseState('{kaputt'), z.emptyState())
  assert.equal(z.parseState(JSON.stringify({ entries: [{ start: 'x' }, { start: 1, end: null }] })).entries.length, 1)
})
