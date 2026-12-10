// Excel-Export mit ExcelJS.
// Blatt 1 „Dashboard“: Kennzahlen, Monatsübersicht, Stunden je Baustelle, Tage über 10 h –
//   alles als Formeln auf die Monatsblätter. Rechts daneben die Parameter (Erfassungsbeginn,
//   Stichtag, Sollzeiten, Pausenregel), auf die sich die Formeln der Monatsblätter beziehen.
// Ab Blatt 2: ein Blatt je Monat („Sep 2026“), alle mit identischem Aufbau:
//   B3 Monat · B4 Soll · B5 Ist · B6 Differenz · B7 Übertrag Vormonat · B8 neuer Saldo
//   E4 Arbeitstage · E5 Urlaubstage · E6 Krankheitstage · E7 Tage > 10 h · E8 Feiertage
//   H4 Σ Beginn · H5 Σ Ende · H6 Tage mit Zeiten · H7 Ø Beginn · H8 Ø Ende
//   Zeile 10 Tabellenkopf, ab Zeile 11 alle Kalendertage, danach die Summenzeile.
// Die Arbeitsmappe nutzt das 1904-Datumssystem, damit Excel negative Zeiten (Minusstunden)
// als −1:30 anzeigt statt als ######.
import {
  addDays, eachDay, eachMonth, fmtDate, fmtTime, minutesOfDay, monthEnd, monthLabel,
  MONTH_LONG, todayKey, WD_SHORT,
} from './dates.js';
import { balanceUntil, computeDay, DAY_TYPES, groupByDate, makeCtx } from './calc.js';

export const LAYOUT = {
  head: { month: 'B3', target: 'B4', actual: 'B5', diff: 'B6', carry: 'B7', balance: 'B8',
    workDays: 'E4', vacation: 'E5', sick: 'E6', over10: 'E7', holidays: 'E8',
    sumStart: 'H4', sumEnd: 'H5', timedDays: 'H6', avgStart: 'H7', avgEnd: 'H8' },
  tableHeaderRow: 10,
  firstRow: 11,
  cols: ['Datum', 'Wochentag', 'KW', 'Baustelle', 'Beginn', 'Ende', 'Pause', 'Netto-Arbeitszeit', 'Soll', 'Differenz', 'Tagesart', 'Bemerkung'],
};
const MAX_RULES = 5;
const P = { // Parameter auf dem Dashboard
  trackingStart: '$K$5', cutoff: '$K$6', targetRange: '$K$9:$K$15', ruleFirstRow: 18,
};
const MONTHS_HEAD_ROW = 25;

const F = {
  date: 'DD.MM.YYYY', time: 'hh:mm', dur: '[h]:mm', durSigned: '[h]:mm;[Red]-[h]:mm',
  month: '[$-407]MMMM YYYY', pct: '0%', int: '0',
};
const C = {
  ink: 'FF1D2124', red: 'FFC4000B', redSoft: 'FFFFC7CE', redInk: 'FF9C0006',
  grey: 'FFD9D9D9', head: 'FF1D2124', soft: 'FFF1F2F0', white: 'FFFFFFFF',
};

const EPOCH_1904 = Date.UTC(1904, 0, 1);
export function serial1904(key) {
  const [y, m, d] = key.split('-').map(Number);
  return (Date.UTC(y, m - 1, d) - EPOCH_1904) / 86400000;
}
const q = (name) => `'${name.replace(/'/g, "''")}'`;
const thin = { style: 'thin', color: { argb: 'FFBFBFBF' } };
const box = { top: thin, left: thin, bottom: thin, right: thin };

/** Zeitraum auf ganze Monate erweitern */
export function normalizePeriod(from, to) {
  return { from: from.slice(0, 8) + '01', to: monthEnd(to) };
}

/** Werte so berechnen, wie die App sie sieht – für Prüfung und Vorschau */
export function periodSummary({ entries, sites, settings, from, to, now = Date.now() }) {
  ({ from, to } = normalizePeriod(from, to));
  const cutoff = todayKey(now) < to ? todayKey(now) : to;
  const byDate = groupByDate(entries);
  const ctx = makeCtx(settings, entries, { now, cutoff });
  const carry0 = balanceUntil(addDays(from, -1), byDate, { ...ctx, cutoff: todayKey(now) });
  const siteName = new Map(sites.map((s) => [s.id, s.name]));
  let carry = carry0;
  const months = eachMonth(from, to).map(({ y, m }) => {
    const mFrom = `${y}-${String(m).padStart(2, '0')}-01`;
    const days = eachDay(mFrom, monthEnd(mFrom)).map((k) => computeDay(k, byDate.get(k), ctx));
    const sum = (f) => days.reduce((s, d) => s + f(d), 0);
    const timed = days.filter((d) => d.start != null && d.sessions.every((x) => x.end != null));
    const res = {
      y, m, name: monthLabel(y, m), days,
      target: sum((d) => d.targetMin), actual: sum((d) => d.netMin),
      workDays: days.filter((d) => d.netMin > 0).length,
      vacation: days.filter((d) => d.type === 'vacation').length,
      sick: days.filter((d) => d.type === 'sick').length,
      holidays: days.filter((d) => d.type === 'holiday').length,
      over10: days.filter((d) => d.netMin > 600).length,
      sumStart: timed.reduce((s, d) => s + minutesOfDay(d.start), 0),
      sumEnd: timed.reduce((s, d) => s + minutesOfDay(d.end), 0),
      timedDays: timed.length,
    };
    res.diff = res.actual - res.target;
    res.carry = carry;
    res.balance = carry + res.diff;
    carry = res.balance;
    return res;
  });
  const bySite = new Map();
  for (const mo of months) for (const d of mo.days) {
    if (!d.netMin) continue;
    const k = d.siteId && siteName.has(d.siteId) ? siteName.get(d.siteId) : '';
    bySite.set(k, (bySite.get(k) || 0) + d.netMin);
  }
  const tot = (f) => months.reduce((s, mo) => s + mo[f], 0);
  return {
    from, to, cutoff, carry0, months, bySite,
    actual: tot('actual'), target: tot('target'), diff: tot('diff'),
    balance: months.length ? months[months.length - 1].balance : carry0,
    workDays: tot('workDays'), vacation: tot('vacation'), sick: tot('sick'), over10: tot('over10'),
    sumStart: tot('sumStart'), sumEnd: tot('sumEnd'), timedDays: tot('timedDays'),
  };
}

/**
 * Arbeitsmappe erzeugen. ExcelJS wird übergeben (Browser: dynamischer Import, Node: import).
 * Rückgabe: { workbook, summary, fileName }
 */
export function buildWorkbook(ExcelJS, { entries, sites, settings, from, to, now = Date.now() }) {
  const summary = periodSummary({ entries, sites, settings, from, to, now });
  const siteName = new Map(sites.map((s) => [s.id, s.name]));
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Riedel-Tools Arbeitszeit';
  wb.created = new Date(now);
  wb.properties.date1904 = true;
  wb.calcProperties = { fullCalcOnLoad: true };

  const dash = wb.addWorksheet('Dashboard', {
    properties: { tabColor: { argb: 'FFFF0000' } },
    views: [{ showGridLines: false }],
  });
  const months = summary.months;
  const monthSheets = [];

  // ---------------- Monatsblätter ----------------
  months.forEach((mo, idx) => {
    const ws = wb.addWorksheet(mo.name, { views: [{ state: 'frozen', ySplit: LAYOUT.tableHeaderRow, topLeftCell: `A${LAYOUT.firstRow}`, showGridLines: false }] });
    monthSheets.push(ws);
    const first = LAYOUT.firstRow;
    const last = first + mo.days.length - 1;
    const total = last + 1;
    const rng = (col) => `${col}${first}:${col}${last}`;

    ws.columns = [
      { width: 18 }, { width: 15 }, { width: 5 }, { width: 24 }, { width: 8 }, { width: 8 },
      { width: 8 }, { width: 11 }, { width: 8 }, { width: 10 }, { width: 10 }, { width: 30 },
    ];

    ws.getCell('A1').value = `Arbeitszeitnachweis ${MONTH_LONG[mo.m - 1]} ${mo.y}`;
    ws.getCell('A1').font = { bold: true, size: 16, color: { argb: C.ink } };
    ws.getCell('A2').value = [settings.name, 'erstellt am ' + fmtDate(todayKey(now)) + ' ' + fmtTime(now)].filter(Boolean).join(' · ');
    ws.getCell('A2').font = { size: 9, color: { argb: 'FF5F666B' } };
    const back = ws.getCell('L1');
    back.value = { formula: 'HYPERLINK("#Dashboard!A1","← Dashboard")' };
    back.font = { color: { argb: 'FF2F5F8A' }, underline: true };
    back.alignment = { horizontal: 'right' };

    const label = (addr, text) => {
      const c = ws.getCell(addr); c.value = text; c.font = { bold: true, color: { argb: 'FF3A4045' } };
    };
    const val = (addr, formula, numFmt) => {
      const c = ws.getCell(addr);
      c.value = typeof formula === 'string' ? { formula } : formula;
      c.numFmt = numFmt; c.font = { bold: true }; c.alignment = { horizontal: 'right' };
      c.border = { bottom: thin };
    };
    label('A3', 'Monat'); val('B3', serial1904(`${mo.y}-${String(mo.m).padStart(2, '0')}-01`), F.month);
    label('A4', 'Soll'); val('B4', `SUM(${rng('I')})`, F.dur);
    label('A5', 'Ist'); val('B5', `SUM(${rng('H')})`, F.dur);
    label('A6', 'Differenz'); val('B6', 'B5-B4', F.durSigned);
    label('A7', 'Übertrag Vormonat');
    val('B7', idx === 0 ? 'Dashboard!$B$8' : `${q(months[idx - 1].name)}!$B$8`, F.durSigned);
    label('A8', 'Neuer Saldo'); val('B8', 'B7+B6', F.durSigned);
    ws.getCell('B8').font = { bold: true, size: 12 };
    label('D4', 'Arbeitstage'); val('E4', `COUNTIF(${rng('H')},">0")`, F.int);
    label('D5', 'Urlaubstage'); val('E5', `COUNTIF(${rng('K')},"Urlaub")`, F.int);
    label('D6', 'Krankheitstage'); val('E6', `COUNTIF(${rng('K')},"Krank")`, F.int);
    label('D7', 'Tage über 10 h'); val('E7', `COUNTIF(${rng('H')},">"&10/24)`, F.int);
    label('D8', 'Feiertage'); val('E8', `COUNTIF(${rng('K')},"Feiertag")`, F.int);
    label('G4', 'Σ Beginn'); val('H4', `SUM(${rng('E')})`, F.dur);
    label('G5', 'Σ Ende'); val('H5', `SUM(${rng('F')})`, F.dur);
    label('G6', 'Anz. Zeiten'); val('H6', `COUNT(${rng('E')})`, F.int);
    label('G7', 'Ø Beginn'); val('H7', 'IF(H6=0,"",H4/H6)', F.time);
    label('G8', 'Ø Ende'); val('H8', 'IF(H6=0,"",H5/H6)', F.time);
    for (const a of ['B6', 'B7', 'B8']) {
      ws.addConditionalFormatting({ ref: a, rules: [{ type: 'cellIs', operator: 'lessThan', formulae: ['0'], style: { font: { color: { argb: C.red }, bold: true } } }] });
    }
    ws.addConditionalFormatting({ ref: 'E7', rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: ['0'], style: { font: { color: { argb: C.redInk }, bold: true }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redSoft } } } }] });

    // Pausenformel aus den Regeln auf dem Dashboard (größte Schwelle zuerst)
    const nRules = Math.min(MAX_RULES, settings.breakRules.length);
    const rulesSorted = [...Array(nRules).keys()]; // Zeilen auf dem Dashboard sind absteigend sortiert
    const pauseFormula = (r) => {
      let f = '0';
      for (let i = rulesSorted.length - 1; i >= 0; i--) {
        const row = P.ruleFirstRow + i;
        f = `IF(MOD(F${r}-E${r},1)>Dashboard!$K$${row},Dashboard!$L$${row},${f})`;
      }
      return `IF(OR(E${r}="",F${r}=""),0,${f})`;
    };

    const rows = mo.days.map((d, i) => {
      const r = first + i;
      const hasTimes = d.start != null && d.sessions.every((s) => s.end != null);
      const notes = [];
      if (d.holiday) notes.push(d.holiday);
      if (d.otherSites.length) notes.push('auch: ' + d.otherSites.map((s) => siteName.get(s) || '?').join(', '));
      if (d.breakSource === 'gap') notes.push('Pause = Unterbrechung');
      if (d.breakSource === 'manual') notes.push('Pause manuell');
      if (d.open) notes.push('Check-out fehlt');
      if (d.note) notes.push(d.note);
      return [
        serial1904(d.date),
        { formula: `CHOOSE(WEEKDAY(A${r},2),${WD_SHORT.map((w) => `"${w}"`).join(',')})` },
        { formula: `WEEKNUM(A${r},21)` },
        d.siteId ? siteName.get(d.siteId) || '' : '',
        hasTimes ? minutesOfDay(d.start) / 1440 : null,
        hasTimes ? minutesOfDay(d.end) / 1440 : null,
        hasTimes && (d.breakSource === 'gap' || d.breakSource === 'manual') ? d.breakMin / 1440 : { formula: pauseFormula(r) },
        { formula: `IF(OR(E${r}="",F${r}=""),0,MAX(0,MOD(F${r}-E${r},1)-G${r}))` },
        { formula: `IF(OR($A${r}<Dashboard!${P.trackingStart},$A${r}>Dashboard!${P.cutoff},$K${r}="Urlaub",$K${r}="Krank",$K${r}="Feiertag"),0,INDEX(Dashboard!${P.targetRange},WEEKDAY($A${r},2)))` },
        { formula: `H${r}-I${r}` },
        d.type ? DAY_TYPES[d.type] : '',
        notes.join(' · '),
      ];
    });

    // Formatierte Excel-Tabelle (Filter) über die Kalendertage; die Summenzeile steht direkt darunter
    // als normale Zeile (ExcelJS schreibt eigene Formeln der Tabellen-Ergebniszeile nicht korrekt).
    ws.addTable({
      name: `Monat_${mo.y}_${String(mo.m).padStart(2, '0')}`,
      ref: `A${LAYOUT.tableHeaderRow}`,
      headerRow: true,
      totalsRow: false,
      style: { theme: 'TableStyleLight1', showRowStripes: false },
      columns: LAYOUT.cols.map((name) => ({ name, filterButton: true })),
      rows,
    });
    ws.getCell(`A${total}`).value = 'Summe';
    for (const col of 'GHIJ') ws.getCell(`${col}${total}`).value = { formula: `SUBTOTAL(109,${rng(col)})` };
    ws.getCell(`E${total}`).value = { formula: `"Tage: "&COUNTIF(${rng('H')},">0")` };

    // Formate
    for (let r = first; r <= total; r++) {
      const row = ws.getRow(r);
      row.getCell(1).numFmt = F.date;
      row.getCell(3).numFmt = F.int;
      if (r < total) { row.getCell(5).numFmt = F.time; row.getCell(6).numFmt = F.time; }
      for (const c of [7, 8, 9]) row.getCell(c).numFmt = F.dur;
      row.getCell(10).numFmt = F.durSigned;
      for (let c = 1; c <= 12; c++) row.getCell(c).border = box;
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'center' };
      row.getCell(12).alignment = { wrapText: true, vertical: 'top' };
      if (r < total && String(row.getCell(12).value || '').length <= 34) row.height = 17;
    }
    const hr = ws.getRow(LAYOUT.tableHeaderRow);
    hr.height = 32;
    for (let c = 1; c <= 12; c++) {
      const cell = hr.getCell(c);
      cell.font = { bold: true, color: { argb: C.white } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.head } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = box;
    }
    const tr = ws.getRow(total);
    for (let c = 1; c <= 12; c++) {
      const cell = tr.getCell(c);
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.soft } };
      cell.border = { ...box, top: { style: 'medium', color: { argb: C.ink } } };
    }

    // Bedingte Formate: Wochenende/Feiertag grau, negative Differenz rot, > 10 h rot hinterlegt
    ws.addConditionalFormatting({
      ref: `A${first}:L${last}`,
      rules: [
        { type: 'expression', priority: 2, formulae: [`$H${first}>10/24`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redSoft } }, font: { color: { argb: C.redInk } } } },
        { type: 'expression', priority: 3, formulae: [`OR(WEEKDAY($A${first},2)>5,$K${first}="Feiertag")`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.grey } } } },
      ],
    });
    ws.addConditionalFormatting({
      ref: `J${first}:J${total}`,
      rules: [{ type: 'cellIs', priority: 1, operator: 'lessThan', formulae: ['0'], style: { font: { color: { argb: C.red }, bold: true } } }],
    });
    ws.dataValidations.add(`K${first}:K${last}`, {
      type: 'list', allowBlank: true, formulae: ['"Arbeit,Urlaub,Krank,Feiertag"'],
      showErrorMessage: true, errorTitle: 'Tagesart', error: 'Bitte Arbeit, Urlaub, Krank oder Feiertag wählen.',
    });

    ws.pageSetup = {
      paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1,
      horizontalCentered: true, printArea: `A1:L${total}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.25, footer: 0.25 },
    };
    ws.headerFooter = { oddFooter: `&L&8Riedel-Tools · Arbeitszeit&R&8${mo.name}` };
  });

  // ---------------- Dashboard ----------------
  dash.columns = [
    { width: 30 }, { width: 13 }, { width: 13 }, { width: 13 }, { width: 15 }, { width: 18 },
    { width: 11 }, { width: 9 }, { width: 9 }, { width: 22 }, { width: 12 }, { width: 12 }, { width: 13 },
  ];
  dash.getCell('A1').value = 'Arbeitszeit – Auswertung';
  dash.getCell('A1').font = { bold: true, size: 18, color: { argb: C.ink } };
  dash.getCell('A2').value = [settings.name, `Zeitraum ${fmtDate(summary.from)} – ${fmtDate(summary.to)}`, `erstellt am ${fmtDate(todayKey(now))} ${fmtTime(now)}`].filter(Boolean).join(' · ');
  dash.getCell('A2').font = { size: 10, color: { argb: 'FF5F666B' } };

  const section = (addr, text) => {
    const c = dash.getCell(addr); c.value = text;
    c.font = { bold: true, size: 12, color: { argb: C.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.head } };
  };
  const nM = months.length;
  const mFirst = MONTHS_HEAD_ROW + 1;
  const mLast = MONTHS_HEAD_ROW + nM;
  const mr = (col) => nM ? `${col}${mFirst}:${col}${mLast}` : `${col}${mFirst}:${col}${mFirst}`;

  // Kennzahlen
  section('A4', 'Kennzahlen'); dash.mergeCells('A4:B4');
  const kpis = [
    ['Ist-Stunden', `SUM(${mr('B')})`, F.dur],
    ['Soll-Stunden', `SUM(${mr('C')})`, F.dur],
    ['Differenz Ist − Soll', 'B5-B6', F.durSigned],
    ['Saldo-Übertrag vor dem Zeitraum', summary.carry0 / 1440, F.durSigned],
    ['Überstundensaldo (kumuliert)', 'B8+B7', F.durSigned],
    ['Arbeitstage', `SUM(${mr('G')})`, F.int],
    ['Ø Arbeitszeit je Arbeitstag', 'IF(B10=0,0,B5/B10)', F.dur],
    ['Ø Beginn', `IF(SUM(${mr('M')})=0,"",SUM(${mr('K')})/SUM(${mr('M')}))`, F.time],
    ['Ø Ende', `IF(SUM(${mr('M')})=0,"",SUM(${mr('L')})/SUM(${mr('M')}))`, F.time],
    ['Urlaubstage', `SUM(${mr('H')})`, F.int],
    ['Krankheitstage', `SUM(${mr('I')})`, F.int],
    ['Tage über 10 h (ArbZG)', `SUM(${mr('J')})`, F.int],
  ];
  kpis.forEach(([lab, v, fmt], i) => {
    const r = 5 + i;
    const a = dash.getCell(`A${r}`); a.value = lab; a.border = { bottom: thin };
    const b = dash.getCell(`B${r}`);
    b.value = typeof v === 'string' ? { formula: v } : v;
    b.numFmt = fmt; b.font = { bold: true, size: 12 }; b.alignment = { horizontal: 'right' }; b.border = { bottom: thin };
  });
  dash.getCell('A8').note = 'Saldo aller Tage vor dem Zeitraum (inkl. Startsaldo aus den Einstellungen). Hier änderbar.';
  dash.getCell('B9').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.soft } };
  dash.getCell('B9').font = { bold: true, size: 14 };
  for (const a of ['B7', 'B9']) dash.addConditionalFormatting({ ref: a, rules: [{ type: 'cellIs', operator: 'lessThan', formulae: ['0'], style: { font: { color: { argb: C.red }, bold: true } } }] });
  dash.addConditionalFormatting({ ref: 'A16:B16', rules: [{ type: 'expression', formulae: ['$B$16>0'], style: { font: { color: { argb: C.redInk }, bold: true }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redSoft } } } }] });

  // Parameter
  section('J4', 'Parameter für die Formeln'); dash.mergeCells('J4:L4');
  const param = (r, lab, v, fmt, note) => {
    dash.getCell(`J${r}`).value = lab;
    const c = dash.getCell(`K${r}`); c.value = v; c.numFmt = fmt;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8D6' } }; c.border = box;
    if (note) dash.getCell(`J${r}`).note = note;
  };
  const ctx = makeCtx(settings, entries, { now });
  param(5, 'Erfassungsbeginn', serial1904(ctx.trackingStart), F.date, 'Vor diesem Tag zählt kein Soll.');
  param(6, 'Stichtag (Soll bis)', serial1904(summary.cutoff), F.date, 'Nach diesem Tag zählt kein Soll (Export-Datum).');
  dash.getCell('J8').value = 'Sollzeit je Wochentag'; dash.getCell('J8').font = { bold: true };
  ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'].forEach((w, i) => {
    param(9 + i, w, (settings.targetMinutes[i] || 0) / 1440, F.dur);
  });
  dash.getCell('J17').value = 'Pausenregel'; dash.getCell('J17').font = { bold: true };
  dash.getCell('K17').value = 'mehr als'; dash.getCell('L17').value = 'Pause';
  for (const a of ['K17', 'L17']) { dash.getCell(a).font = { bold: true }; dash.getCell(a).alignment = { horizontal: 'right' }; }
  const rules = [...settings.breakRules].sort((a, b) => b.afterMin - a.afterMin).slice(0, MAX_RULES);
  rules.forEach((ru, i) => {
    const r = P.ruleFirstRow + i;
    dash.getCell(`J${r}`).value = `Regel ${i + 1}`;
    param(r, `Regel ${i + 1}`, ru.afterMin / 1440, F.dur);
    const l = dash.getCell(`L${r}`); l.value = ru.breakMin / 1440; l.numFmt = F.dur;
    l.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8D6' } }; l.border = box;
  });
  dash.getCell(`J${P.ruleFirstRow + MAX_RULES}`).value = 'Regeln absteigend sortiert lassen.';
  dash.getCell(`J${P.ruleFirstRow + MAX_RULES}`).font = { italic: true, size: 9, color: { argb: 'FF5F666B' } };

  // Monatsübersicht
  section(`A${MONTHS_HEAD_ROW - 1}`, 'Monatsübersicht'); dash.mergeCells(`A${MONTHS_HEAD_ROW - 1}:F${MONTHS_HEAD_ROW - 1}`);
  const mHead = ['Monat', 'Ist', 'Soll', 'Differenz', 'Saldo kumuliert', 'Monatsblatt', 'Arbeitstage', 'Urlaub', 'Krank', 'Tage > 10 h', 'Σ Beginn', 'Σ Ende', 'Tage mit Zeiten'];
  mHead.forEach((h, i) => {
    const c = dash.getRow(MONTHS_HEAD_ROW).getCell(i + 1);
    c.value = h; c.font = { bold: true, color: { argb: C.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3A4045' } };
    c.alignment = { horizontal: i ? 'center' : 'left', wrapText: true }; c.border = box;
  });
  const H = LAYOUT.head;
  months.forEach((mo, i) => {
    const r = mFirst + i;
    const s = q(mo.name);
    const ref = (a) => ({ formula: `${s}!${a.replace(/([A-Z]+)(\d+)/, '$$$1$$$2')}` });
    const vals = [
      { formula: `${s}!$B$3` }, ref(H.actual), ref(H.target), ref(H.diff), ref(H.balance),
      { formula: `HYPERLINK("#${s}!A1","${mo.name} →")` },
      ref(H.workDays), ref(H.vacation), ref(H.sick), ref(H.over10), ref(H.sumStart), ref(H.sumEnd), ref(H.timedDays),
    ];
    const fmts = [F.month, F.dur, F.dur, F.durSigned, F.durSigned, null, F.int, F.int, F.int, F.int, F.dur, F.dur, F.int];
    vals.forEach((v, j) => {
      const c = dash.getRow(r).getCell(j + 1);
      c.value = v; if (fmts[j]) c.numFmt = fmts[j]; c.border = box;
      if (j === 5) c.font = { color: { argb: 'FF2F5F8A' }, underline: true };
      if (j >= 10) c.font = { color: { argb: 'FF8A9095' } };
    });
  });
  if (nM) {
    dash.addConditionalFormatting({ ref: `D${mFirst}:E${mLast}`, rules: [{ type: 'cellIs', operator: 'lessThan', formulae: ['0'], style: { font: { color: { argb: C.red }, bold: true } } }] });
    dash.addConditionalFormatting({ ref: `J${mFirst}:J${mLast}`, rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: ['0'], style: { font: { color: { argb: C.redInk }, bold: true }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redSoft } } } }] });
  }

  // Stunden je Baustelle
  let r0 = mLast + 3;
  section(`A${r0}`, 'Stunden je Baustelle'); dash.mergeCells(`A${r0}:C${r0}`);
  r0++;
  ['Baustelle', 'Stunden', 'Anteil'].forEach((h, i) => {
    const c = dash.getRow(r0).getCell(i + 1);
    c.value = h; c.font = { bold: true, color: { argb: C.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3A4045' } }; c.border = box;
  });
  const siteNames = [...summary.bySite.keys()].filter(Boolean).sort((a, b) => a.localeCompare(b, 'de'));
  const sFirst = r0 + 1;
  siteNames.forEach((name, i) => {
    const r = sFirst + i;
    dash.getCell(`A${r}`).value = name;
    const parts = months.map((mo) => {
      const s = q(mo.name);
      const l = LAYOUT.firstRow + mo.days.length - 1;
      return `SUMIF(${s}!$D$${LAYOUT.firstRow}:$D$${l},$A${r},${s}!$H$${LAYOUT.firstRow}:$H$${l})`;
    });
    dash.getCell(`B${r}`).value = { formula: parts.join('+') || '0' };
  });
  const noneRow = sFirst + siteNames.length;
  dash.getCell(`A${noneRow}`).value = '(ohne Baustelle)';
  dash.getCell(`A${noneRow}`).font = { italic: true };
  dash.getCell(`B${noneRow}`).value = { formula: siteNames.length ? `$B$5-SUM(B${sFirst}:B${noneRow - 1})` : '$B$5' };
  for (let r = sFirst; r <= noneRow; r++) {
    dash.getCell(`B${r}`).numFmt = F.dur;
    dash.getCell(`C${r}`).value = { formula: `IF($B$5=0,0,B${r}/$B$5)` };
    dash.getCell(`C${r}`).numFmt = F.pct;
    for (const col of 'ABC') dash.getCell(`${col}${r}`).border = box;
  }

  // Tage über 10 h
  let t0 = noneRow + 3;
  section(`A${t0}`, 'Tage über 10 h Netto (ArbZG § 3: max. 10 h)'); dash.mergeCells(`A${t0}:F${t0}`);
  t0++;
  ['Datum', 'Netto', 'Monatsblatt', 'Baustelle'].forEach((h, i) => {
    const c = dash.getRow(t0).getCell(i + 1);
    if (i === 3) dash.mergeCells(`D${t0}:F${t0}`);
    c.value = h; c.font = { bold: true, color: { argb: C.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3A4045' } }; c.border = box;
  });
  const longDays = [];
  months.forEach((mo) => mo.days.forEach((d, i) => { if (d.netMin > 600) longDays.push({ mo, row: LAYOUT.firstRow + i }); }));
  if (!longDays.length) {
    dash.getCell(`A${t0 + 1}`).value = 'Keine Tage über 10 h im Zeitraum.';
    dash.getCell(`A${t0 + 1}`).font = { italic: true, color: { argb: 'FF5F666B' } };
  }
  longDays.forEach(({ mo, row }, i) => {
    const r = t0 + 1 + i;
    const s = q(mo.name);
    const cells = [
      [{ formula: `${s}!A${row}` }, F.date], [{ formula: `${s}!H${row}` }, F.dur],
      [{ formula: `HYPERLINK("#${s}!A${row}","${mo.name} →")` }, null], [{ formula: `${s}!D${row}&""` }, null],
    ];
    cells.forEach(([v, fmt], j) => {
      const c = dash.getRow(r).getCell(j + 1); c.value = v; if (fmt) c.numFmt = fmt; c.border = box;
    });
    dash.getCell(`C${r}`).font = { color: { argb: 'FF2F5F8A' }, underline: true };
    dash.mergeCells(`D${r}:F${r}`);
  });
  if (longDays.length) {
    dash.addConditionalFormatting({
      ref: `A${t0 + 1}:B${t0 + longDays.length}`,
      rules: [{ type: 'expression', formulae: [`$B${t0 + 1}>10/24`], style: { font: { color: { argb: C.redInk }, bold: true }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.redSoft } } } }],
    });
  }

  dash.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.25, footer: 0.25 } };

  const fileName = `Arbeitszeit_${summary.from.slice(0, 7)}_bis_${summary.to.slice(0, 7)}.xlsx`;
  return { workbook: wb, summary, fileName };
}
