import { useMemo, useState } from 'react';
import { computeRange, DAY_TYPES, groupByDate, makeCtx } from '../lib/calc.js';
import { addDays, fmtDate, fmtDur, fmtTime, monthEnd, monthStart, MONTH_LONG, todayKey, WD_SHORT, weekdayIdx } from '../lib/dates.js';
import DayEditor from './DayEditor.jsx';

export default function Entries({ data, editDay, setEditDay }) {
  const { entries, sites, settings } = data;
  const today = todayKey();
  const [month, setMonth] = useState(monthStart(editDay || today));
  const byDate = useMemo(() => groupByDate(entries), [entries]);
  const days = useMemo(() => {
    const ctx = makeCtx(settings, entries, { cutoff: today });
    return computeRange(month, monthEnd(month), byDate, ctx);
  }, [entries, settings, month, byDate, today]);
  const sum = (f) => days.reduce((s, d) => s + f(d), 0);
  const ist = sum((d) => d.netMin), soll = sum((d) => d.targetMin);
  const siteName = (id) => sites.find((s) => s.id === id)?.name || '';
  const [y, m] = month.split('-').map(Number);
  const list = [...days].reverse().filter((d) => d.date <= today || d.sessions.length || d.absence);

  return (
    <div className="entries">
      <div className="month-nav">
        <button type="button" className="icon-btn big-icon" onClick={() => setMonth(monthStart(addDays(month, -1)))} aria-label="Vormonat">‹</button>
        <h2>{MONTH_LONG[m - 1]} {y}</h2>
        <button type="button" className="icon-btn big-icon" onClick={() => setMonth(monthStart(addDays(monthEnd(month), 1)))} aria-label="Nächster Monat">›</button>
      </div>
      <div className="month-sum">
        <div><span className="muted">Ist</span><strong>{fmtDur(ist)}</strong></div>
        <div><span className="muted">Soll</span><strong>{fmtDur(soll)}</strong></div>
        <div><span className="muted">Differenz</span><strong className={ist - soll < 0 ? 'neg' : 'pos'}>{fmtDur(ist - soll, true)}</strong></div>
      </div>
      <button type="button" className="btn btn-block" onClick={() => setEditDay(today)}>+ Eintrag anlegen (Tag wählen)</button>
      <ul className="day-list">
        {list.map((d) => {
          const off = weekdayIdx(d.date) >= 5 || d.type === 'holiday';
          return (
            <li key={d.date}>
              <button type="button" className={`day ${off ? 'off' : ''} ${d.date === today ? 'is-today' : ''}`} onClick={() => setEditDay(d.date)}>
                <span className="day-date"><b>{WD_SHORT[weekdayIdx(d.date)]}</b> {fmtDate(d.date).slice(0, 6)}</span>
                <span className="day-mid">
                  {d.sessions.length
                    ? <>{fmtTime(d.start)}–{d.open ? '…' : fmtTime(d.end)} <span className="muted">· P {d.breakMin}′{d.siteId ? ' · ' + siteName(d.siteId) : ''}</span></>
                    : <span className="muted">{d.holiday || (d.type ? DAY_TYPES[d.type] : off ? '' : 'kein Eintrag')}</span>}
                  {d.type && d.type !== 'work' && d.sessions.length > 0 && <span className="tag">{DAY_TYPES[d.type]}</span>}
                </span>
                <span className="day-net">
                  {d.netMin ? fmtDur(d.netMin) : ''}
                  {(d.targetMin || d.netMin) ? <small className={d.diffMin < 0 ? 'neg' : 'pos'}>{fmtDur(d.diffMin, true)}</small> : null}
                </span>
                {d.netMin > 600 && <span className="flag" title="über 10 h">!</span>}
              </button>
            </li>
          );
        })}
        {!list.length && <li className="muted pad">Keine Tage in diesem Monat.</li>}
      </ul>
      {editDay && <DayEditor dayKey={editDay} data={data} byDate={byDate} onClose={() => setEditDay(null)} onChangeDay={setEditDay} />}
    </div>
  );
}
