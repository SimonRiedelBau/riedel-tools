// Erzeugt mit dem Testdaten-Generator eine Excel-Datei und die von der App berechneten
// Sollwerte (JSON) – Grundlage für scripts/verify-excel.py.
// Aufruf: node scripts/excel-testexport.js [ausgabe.xlsx] [JJJJ-MM-TT als „heute“]
import ExcelJS from 'exceljs';
import { writeFileSync } from 'node:fs';
import { generateTestData } from '../src/lib/testdata.js';
import { buildWorkbook } from '../src/lib/excel.js';
import { DEFAULT_SETTINGS } from '../src/lib/calc.js';

const out = process.argv[2] || 'Arbeitszeit_Testdaten.xlsx';
const today = process.argv[3] || '2026-12-10';
const [y, m, d] = today.split('-').map(Number);
const now = new Date(y, m - 1, d, 10, 0).getTime();

const data = generateTestData({ now });
const settings = { ...DEFAULT_SETTINGS, name: 'Testperson', startBalanceMin: 150 };
const { workbook, summary } = buildWorkbook(ExcelJS, { ...data, settings, from: data.from, to: data.to, now });
await workbook.xlsx.writeFile(out);

const expected = {
  from: summary.from, to: summary.to, carry0: summary.carry0,
  totals: {
    actual: summary.actual, target: summary.target, diff: summary.diff, balance: summary.balance,
    workDays: summary.workDays, vacation: summary.vacation, sick: summary.sick, over10: summary.over10,
    avgStart: summary.timedDays ? summary.sumStart / summary.timedDays : null,
    avgEnd: summary.timedDays ? summary.sumEnd / summary.timedDays : null,
  },
  months: summary.months.map((mo) => ({
    name: mo.name, actual: mo.actual, target: mo.target, diff: mo.diff, carry: mo.carry, balance: mo.balance,
    workDays: mo.workDays, vacation: mo.vacation, sick: mo.sick, over10: mo.over10, holidays: mo.holidays,
    days: mo.days.map((x) => ({ date: x.date, net: x.netMin, target: x.targetMin, pause: x.breakMin, type: x.type })),
  })),
  sites: Object.fromEntries(summary.bySite),
};
writeFileSync(out.replace(/\.xlsx$/, '.expected.json'), JSON.stringify(expected, null, 1));
console.log(`geschrieben: ${out}  (${summary.months.length} Monatsblätter, Zeitraum ${summary.from} – ${summary.to})`);
