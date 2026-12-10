import { useMemo, useState } from 'react';
import { repo } from '../data/repository.js';
import { computeDay, makeCtx } from '../lib/calc.js';
import { addDays, fmtDate, fmtDur, fmtTime, timeOnDay, WD_LONG, weekdayIdx } from '../lib/dates.js';
import { holidayName } from '../lib/holidays.js';
import Sheet from './Sheet.jsx';
import TimeInput from './TimeInput.jsx';

const TYPES = [
  { id: 'work', label: 'Arbeit' },
  { id: 'vacation', label: 'Urlaub' },
  { id: 'sick', label: 'Krank' },
  { id: 'holiday', label: 'Feiertag' },
];

function toDraft(list, key, settings) {
  const sessions = list.filter((e) => e.type === 'work' && e.start != null).map((e) => ({
    id: e.id, orig: e, start: fmtTime(e.start), end: e.end != null ? fmtTime(e.end) : '',
    siteId: e.siteId || '', breakMin: e.breakMin ?? '',
  }));
  const absence = [...list].reverse().find((e) => e.type !== 'work') || null;
  const hol = holidayName(key, { mariaHimmelfahrt: settings.mariaHimmelfahrt });
  return {
    type: absence?.type || (hol && !sessions.length ? 'holiday' : 'work'),
    sessions,
    note: list.map((e) => e.note).filter(Boolean).join('; '),
  };
}

export default function DayEditor({ dayKey, data, byDate, onClose, onChangeDay }) {
  const { entries, sites, settings } = data;
  const list = byDate.get(dayKey) || [];
  const [draft, setDraft] = useState(() => toDraft(list, dayKey, settings));
  const [err, setErr] = useState('');
  const hol = holidayName(dayKey, { mariaHimmelfahrt: settings.mariaHimmelfahrt });
  const set = (patch) => { setDraft((d) => ({ ...d, ...patch })); setErr(''); };
  const setSession = (i, patch) => set({ sessions: draft.sessions.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const lastSite = settings.lastSiteId || '';
  const showTimes = draft.type === 'work' || draft.type === 'holiday';

  // Vorschau mit den Entwurfsdaten
  const preview = useMemo(() => {
    try {
      const ents = buildEntries(draft, dayKey, list).filter((e) => !e.deleted);
      return computeDay(dayKey, ents, makeCtx(settings, entries, { cutoff: '9999-12-31' }));
    } catch { return null; }
  }, [draft, dayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    for (const s of draft.sessions) {
      if (!/^\d{2}:\d{2}$/.test(s.start)) { setErr('Bitte bei jedem Zeitraum einen Beginn eintragen.'); return; }
    }
    if (draft.sessions.filter((s) => !s.end).length > 1) { setErr('Nur ein Zeitraum darf ohne Ende (eingecheckt) sein.'); return; }
    const res = buildEntries(draft, dayKey, list);
    for (const e of res) {
      if (e.deleted) await repo.deleteEntry(e);
      else await repo.saveEntry(e);
    }
    onClose();
  }
  async function removeDay() {
    if (!list.length) { onClose(); return; }
    if (!confirm(`Alle Einträge vom ${fmtDate(dayKey)} löschen?`)) return;
    for (const e of list) await repo.deleteEntry(e);
    onClose();
  }

  return (
    <Sheet title={`${WD_LONG[weekdayIdx(dayKey)]}, ${fmtDate(dayKey)}`} onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-danger-ghost" onClick={removeDay}>Tag löschen</button>
          <button type="button" className="btn btn-primary" onClick={save}>Speichern</button>
        </>
      )}>
      <div className="day-switch">
        <button type="button" className="icon-btn big-icon" onClick={() => onChangeDay(addDays(dayKey, -1))} aria-label="Vortag">‹</button>
        <label className="date-pick">
          <span>{fmtDate(dayKey)}</span>
          <input type="date" value={dayKey} onChange={(e) => e.target.value && onChangeDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch { /* ältere Browser */ } }} aria-label="Anderen Tag wählen" />
        </label>
        <button type="button" className="icon-btn big-icon" onClick={() => onChangeDay(addDays(dayKey, 1))} aria-label="Folgetag">›</button>
      </div>
      {hol && <p className="hint">Gesetzlicher Feiertag in Bayern: <strong>{hol}</strong></p>}

      <fieldset className="seg" aria-label="Tagesart">
        {TYPES.map((t) => (
          <button key={t.id} type="button" className={draft.type === t.id ? 'on' : ''} onClick={() => set({ type: t.id })}>{t.label}</button>
        ))}
      </fieldset>
      {draft.type === 'holiday' && <p className="hint">Soll an Feiertagen = 0. Eingetragene Arbeitszeit zählt als Überstunden.</p>}
      {(draft.type === 'vacation' || draft.type === 'sick') && <p className="hint">Soll an diesem Tag = 0. {draft.sessions.length ? 'Die Arbeitszeiten dieses Tages werden beim Speichern entfernt.' : ''}</p>}

      {showTimes && (
        <div className="sessions">
          {draft.sessions.map((s, i) => (
            <div className="session" key={s.id || i}>
              <div className="row nowrap">
                <label className="fld"><span>Beginn</span>
                  <TimeInput value={s.start} onChange={(v) => setSession(i, { start: v })} allowEmpty={false} /></label>
                <label className="fld"><span>Ende</span>
                  <TimeInput value={s.end} onChange={(v) => setSession(i, { end: v })} /></label>
                <button type="button" className="icon-btn" aria-label="Zeitraum entfernen" onClick={() => set({ sessions: draft.sessions.filter((_, j) => j !== i) })}>🗑</button>
              </div>
              <div className="row">
                <label className="fld grow"><span>Baustelle</span>
                  <select className="inp" value={s.siteId} onChange={(e) => setSession(i, { siteId: e.target.value })}>
                    <option value="">ohne Baustelle</option>
                    {sites.filter((x) => x.active !== false || x.id === s.siteId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select></label>
                {i === 0 && (
                  <label className="fld"><span>Pause (min)</span>
                    <input type="number" inputMode="numeric" min="0" max="600" className="inp inp-num" placeholder="auto"
                      value={s.breakMin} onChange={(e) => setSession(i, { breakMin: e.target.value })} /></label>
                )}
              </div>
              {!s.end && <p className="hint">Ohne Ende = noch eingecheckt.</p>}
            </div>
          ))}
          <button type="button" className="btn btn-block" onClick={() => set({
            sessions: [...draft.sessions, { start: draft.sessions.length ? '' : '07:00', end: draft.sessions.length ? '' : '16:00', siteId: draft.sessions.at(-1)?.siteId ?? lastSite, breakMin: '' }],
          })}>+ Zeitraum hinzufügen</button>
        </div>
      )}

      <label className="fld"><span>Bemerkung</span>
        <textarea className="inp" rows="2" value={draft.note} onChange={(e) => set({ note: e.target.value })} /></label>

      {preview && (preview.sessions.length > 0 || preview.targetMin > 0) && (
        <p className="preview">
          Netto <strong>{fmtDur(preview.netMin)}</strong>
          {preview.sessions.length ? <> · Pause {preview.breakMin} min ({preview.breakSource === 'rule' ? 'Regel' : preview.breakSource === 'gap' ? 'Unterbrechung' : 'manuell'})</> : null}
          {' '}· Soll {fmtDur(preview.targetMin)} · <span className={preview.diffMin < 0 ? 'neg' : 'pos'}>{fmtDur(preview.diffMin, true)}</span>
        </p>
      )}
      {err && <p className="err">{err}</p>}
    </Sheet>
  );
}

/** Entwurf → zu speichernde/löschende Einträge */
function buildEntries(draft, key, list) {
  const out = [];
  const keepSessions = draft.type === 'work' || draft.type === 'holiday';
  const keptIds = new Set();
  let noteUsed = false;
  const note = draft.note.trim();
  if (draft.type !== 'work') {
    const abs = [...list].reverse().find((e) => e.type !== 'work');
    // Automatischer Feiertag braucht keinen eigenen Eintrag, außer für eine Bemerkung
    const needAbs = draft.type !== 'holiday' || !holidayName(key) || (note && !(keepSessions && draft.sessions.length));
    if (needAbs) {
      out.push({ ...(abs || {}), date: key, type: draft.type, start: null, end: null, siteId: null, breakMin: null, note });
      noteUsed = true;
      if (abs) keptIds.add(abs.id);
    }
  }
  if (keepSessions) {
    draft.sessions.forEach((s, i) => {
      if (!s.start) return;
      const start = timeOnDay(key, s.start);
      let end = s.end ? timeOnDay(key, s.end) : null;
      if (end != null && end <= start) end = timeOnDay(addDays(key, 1), s.end); // über Mitternacht
      const bm = s.breakMin === '' || s.breakMin == null ? null : Math.max(0, Number(s.breakMin) || 0);
      out.push({
        ...(s.orig || {}), date: key, type: 'work', start, end, siteId: s.siteId || null,
        breakMin: i === 0 ? bm : null, note: !noteUsed && i === 0 ? note : '',
      });
      if (s.orig) keptIds.add(s.orig.id);
    });
  }
  for (const e of list) if (!keptIds.has(e.id)) out.push({ ...e, deleted: true });
  return out;
}
