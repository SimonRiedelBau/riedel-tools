import test from 'node:test';
import assert from 'node:assert/strict';
import { bavarianHolidays } from '../src/lib/holidays.js';
import { computeDay, ruleBreak, DEFAULT_SETTINGS, groupByDate, makeCtx, balanceUntil, forgottenCheckout } from '../src/lib/calc.js';
import { timeOnDay, isoWeek } from '../src/lib/dates.js';

const S = DEFAULT_SETTINGS;
const ctx = { settings: S, trackingStart: '2026-01-01', cutoff: '2026-12-31', now: Date.now() };
const work = (date, a, b, extra = {}) => ({ id: date + a, date, type: 'work', start: timeOnDay(date, a), end: b ? timeOnDay(date, b) : null, breakMin: null, ...extra });

test('Feiertage Bayern 2026', () => {
  const h = bavarianHolidays(2026);
  for (const k of ['2026-01-01', '2026-01-06', '2026-04-03', '2026-04-06', '2026-05-01', '2026-05-14',
    '2026-05-25', '2026-06-04', '2026-08-15', '2026-10-03', '2026-11-01', '2026-12-25', '2026-12-26']) {
    assert.ok(h.has(k), k);
  }
  assert.equal(h.size, 13);
  assert.equal(bavarianHolidays(2026, { mariaHimmelfahrt: false }).size, 12);
});

test('Pausenregel ArbZG', () => {
  assert.equal(ruleBreak(360, S.breakRules), 0); // genau 6 h → keine Pause
  assert.equal(ruleBreak(361, S.breakRules), 30);
  assert.equal(ruleBreak(540, S.breakRules), 30);
  assert.equal(ruleBreak(541, S.breakRules), 45);
});

test('Tag mit Regelpause, Unterbrechung und manueller Pause', () => {
  const d1 = computeDay('2026-03-02', [work('2026-03-02', '07:00', '16:30')], ctx);
  assert.equal(d1.breakMin, 45); assert.equal(d1.netMin, 525); assert.equal(d1.targetMin, 480);
  const d2 = computeDay('2026-03-03', [work('2026-03-03', '07:00', '11:00'), work('2026-03-03', '12:00', '16:00')], ctx);
  assert.equal(d2.breakSource, 'gap'); assert.equal(d2.breakMin, 60); assert.equal(d2.netMin, 480);
  const d3 = computeDay('2026-03-04', [work('2026-03-04', '07:00', '15:00', { breakMin: 15 })], ctx);
  assert.equal(d3.netMin, 465);
});

test('Urlaub, Feiertag, Wochenende: Soll 0', () => {
  assert.equal(computeDay('2026-03-05', [{ id: 'u', date: '2026-03-05', type: 'vacation' }], ctx).targetMin, 0);
  const fei = computeDay('2026-05-14', [], ctx);
  assert.equal(fei.type, 'holiday'); assert.equal(fei.targetMin, 0);
  assert.equal(computeDay('2026-03-07', [], ctx).targetMin, 0);
  assert.equal(computeDay('2026-03-09', [], ctx).diffMin, -480); // Werktag ohne Eintrag
});

test('Saldo und vergessenes Check-out', () => {
  const entries = [work('2026-03-02', '07:00', '16:30'), work('2026-03-03', '07:00', null)];
  const c = makeCtx({ ...S, startBalanceMin: 60 }, entries, { cutoff: '2026-03-02' });
  assert.equal(balanceUntil('2026-03-02', groupByDate(entries), c), 60 + 45);
  assert.equal(forgottenCheckout(entries, new Date(2026, 2, 4, 8).getTime()).date, '2026-03-03');
});

test('KW', () => { assert.equal(isoWeek('2026-01-01'), 1); assert.equal(isoWeek('2027-01-01'), 53); });
