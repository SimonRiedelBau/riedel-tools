import { useMemo, useState } from 'react';
import { buildWorkbook, periodSummary } from '../lib/excel.js';
import { fmtDate, fmtDur, monthEnd, todayKey } from '../lib/dates.js';

export default function ExportView({ data }) {
  const today = todayKey();
  const [mode, setMode] = useState('month');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, setYear] = useState(today.slice(0, 4));
  const [from, setFrom] = useState(today.slice(0, 5) + '01-01');
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const period = useMemo(() => {
    if (mode === 'month') return { from: month + '-01', to: monthEnd(month + '-01') };
    if (mode === 'year') return { from: `${year}-01-01`, to: `${year}-12-31` };
    return from <= to ? { from, to } : { from: to, to: from };
  }, [mode, month, year, from, to]);

  const summary = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(period.from) || !/^\d{4}-\d{2}-\d{2}$/.test(period.to)) return null;
    return periodSummary({ ...data, ...period });
  }, [data, period]);

  async function run() {
    setBusy(true); setMsg('');
    try {
      const { default: ExcelJS } = await import('exceljs'); // groß – erst beim Export laden
      const { workbook, fileName } = buildWorkbook(ExcelJS, { ...data, ...period });
      const buf = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const file = new File([blob], fileName, { type: blob.type });
      // Am Handy direkt teilen (Mail, WhatsApp, Dateien), sonst herunterladen
      if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [file], title: fileName }); setMsg('Datei geteilt.'); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMsg(`${fileName} wurde erstellt.`);
    } catch (e) {
      console.error(e);
      setMsg('Export fehlgeschlagen: ' + e.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="page">
      <h2>Excel exportieren</h2>
      <fieldset className="seg" aria-label="Zeitraum">
        {[['month', 'Monat'], ['year', 'Jahr'], ['free', 'Frei']].map(([id, l]) => (
          <button key={id} type="button" className={mode === id ? 'on' : ''} onClick={() => setMode(id)}>{l}</button>
        ))}
      </fieldset>
      {mode === 'month' && <label className="fld"><span>Monat</span><input type="month" className="inp" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>}
      {mode === 'year' && <label className="fld"><span>Jahr</span><input type="number" inputMode="numeric" className="inp" value={year} min="2000" max="2100" onChange={(e) => setYear(e.target.value)} /></label>}
      {mode === 'free' && (
        <div className="row">
          <label className="fld grow"><span>Von</span><input type="date" className="inp" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
          <label className="fld grow"><span>Bis</span><input type="date" className="inp" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
        </div>
      )}
      {summary && (
        <div className="card">
          <p className="muted">Zeitraum {fmtDate(summary.from)} – {fmtDate(summary.to)} · {summary.months.length} Monatsblatt{summary.months.length === 1 ? '' : 'blätter'}
            {mode === 'free' ? ' (auf ganze Monate erweitert)' : ''}</p>
          <div className="month-sum">
            <div><span className="muted">Ist</span><strong>{fmtDur(summary.actual)}</strong></div>
            <div><span className="muted">Soll</span><strong>{fmtDur(summary.target)}</strong></div>
            <div><span className="muted">Saldo</span><strong className={summary.balance < 0 ? 'neg' : 'pos'}>{fmtDur(summary.balance, true)}</strong></div>
          </div>
          {summary.over10 > 0 && <p className="warn">{summary.over10} Tag(e) über 10 h im Zeitraum.</p>}
        </div>
      )}
      <button type="button" className="btn btn-primary btn-block btn-xl" disabled={busy || !summary} onClick={run}>
        {busy ? 'Erstelle Excel …' : 'Excel exportieren'}
      </button>
      {msg && <p className="hint">{msg}</p>}
      <p className="muted small">
        Inhalt: Blatt „Dashboard“ mit Kennzahlen, Monatsübersicht, Stunden je Baustelle und Tagen über 10 h, danach ein Blatt je Monat
        mit allen Kalendertagen. Alle Summen sind Excel-Formeln – Beginn, Ende, Pause und Tagesart lassen sich in Excel korrigieren.
      </p>
    </div>
  );
}
