import { useEffect, useMemo, useRef, useState } from 'react'
import {
  STORAGE_KEY, parseState, openEntry, checkIn, checkOut, undoCheckOut, updateEntry, deleteEntry,
  duration, todayTotal, weekTotal, groupByDay, isForgotten, isoWeek, startOfWeek,
  fmtDuration, fmtTime, toCSV, toLocalInput, fromLocalInput
} from './zeiten.js'

const WEEKDAY = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const DAYSHORT = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })

function useNow(stepMs) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const t = setInterval(tick, stepMs)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick) }
  }, [stepMs])
  return now
}

function usePersistentState() {
  const [state, setState] = useState(() => parseState(localStorage.getItem(STORAGE_KEY)))
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) }, [state])
  // Änderungen aus einem anderen Tab übernehmen
  useEffect(() => {
    const onStorage = e => { if (e.key === STORAGE_KEY) setState(parseState(e.newValue)) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  // Browser bitten, die Daten nicht automatisch zu löschen
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}) }, [])
  return [state, setState]
}

function buzz(pattern) { try { navigator.vibrate?.(pattern) } catch { /* nicht unterstützt */ } }

export default function App() {
  const [state, setState] = usePersistentState()
  const [view, setView] = useState('stempeln')
  const now = useNow(1000)

  return (
    <div className="app">
      <header className="top">
        <a className="home" href="../" title="Zurück zu den Riedel-Tools">
          <img src="./icon-192.png" alt="" width="28" height="28" />
          <span>Riedel-Tools</span>
        </a>
        <span className="sep">/</span>
        <b>Arbeitszeit</b>
      </header>

      <main className="main">
        {view === 'stempeln'
          ? <Stempeln state={state} setState={setState} now={now} />
          : <Verlauf state={state} setState={setState} now={now} />}
      </main>

      <nav className="tabs" aria-label="Ansicht">
        <button aria-pressed={view === 'stempeln'} onClick={() => setView('stempeln')}>Stempeln</button>
        <button aria-pressed={view === 'verlauf'} onClick={() => setView('verlauf')}>Verlauf</button>
      </nav>
    </div>
  )
}

function Stempeln({ state, setState, now }) {
  const open = openEntry(state)
  const forgotten = isForgotten(open, now)
  const [site, setSite] = useState(state.lastSite)
  const [undo, setUndo] = useState(null) // { id, end }
  const undoTimer = useRef(null)
  const sites = useMemo(() => [...new Set(state.entries.map(e => e.site).filter(Boolean))].slice(-20).reverse(), [state.entries])

  useEffect(() => () => clearTimeout(undoTimer.current), [])

  function press() {
    const t = Date.now()
    if (open) {
      setState(s => checkOut(s, t))
      buzz([60, 60, 60])
      setUndo({ id: open.id, end: t })
      clearTimeout(undoTimer.current)
      undoTimer.current = setTimeout(() => setUndo(null), 10000)
    } else {
      setState(s => checkIn(s, t, site))
      buzz(80)
      setUndo(null)
    }
  }

  function doUndo() {
    setState(s => undoCheckOut(s, undo.id))
    setUndo(null)
  }

  return (
    <section className="stempeln">
      <div className="date">{WEEKDAY.format(now)}</div>
      <div className="clock">{fmtTime(now)}</div>

      {forgotten
        ? <Vergessen entry={open} setState={setState} />
        : (
          <>
            <div className={'status ' + (open ? 'in' : 'out')} role="status">
              {open
                ? <>Eingecheckt seit <b>{fmtTime(open.start)}</b>{open.site && <> · {open.site}</>}</>
                : 'Nicht eingecheckt'}
            </div>

            {!open && (
              <label className="site">
                Baustelle <span className="opt">(optional)</span>
                <input list="sites" value={site} onChange={e => setSite(e.target.value)} placeholder="z. B. Ostermeier Taufkirchen" />
                <datalist id="sites">{sites.map(s => <option key={s} value={s} />)}</datalist>
              </label>
            )}
            <button className={'big ' + (open ? 'out' : 'in')} onClick={press}>
              <span className="big-label">{open ? 'Check out' : 'Check in'}</span>
              <span className="big-sub">{open ? fmtDuration(duration(open, now)) + ' h' : 'Arbeitsbeginn'}</span>
            </button>

          </>
        )}

      <div className="sums">
        <div><b>{fmtDuration(todayTotal(state.entries, now))}</b><span>Heute</span></div>
        <div><b>{fmtDuration(weekTotal(state.entries, now))}</b><span>KW {isoWeek(now)}</span></div>
      </div>

      {undo && (
        <div className="toast" role="alert">
          Ausgecheckt um {fmtTime(undo.end)}
          <button onClick={doUndo}>Rückgängig</button>
        </div>
      )}
    </section>
  )
}

/** Eintrag vom Vortag noch offen: Endzeit nachtragen. */
function Vergessen({ entry, setState }) {
  const suggest = Math.min(entry.start + 8 * 3600e3, new Date(entry.start).setHours(23, 59, 0, 0))
  const [end, setEnd] = useState(toLocalInput(suggest))
  const endMs = fromLocalInput(end)
  const ok = endMs !== null && endMs > entry.start && endMs <= Date.now()
  return (
    <div className="forgot">
      <h2>Check out vergessen?</h2>
      <p>Du bist seit <b>{DAYSHORT.format(entry.start)}, {fmtTime(entry.start)}</b> eingecheckt. Wann war Feierabend?</p>
      <input type="datetime-local" value={end} min={toLocalInput(entry.start)} onChange={e => setEnd(e.target.value)} />
      <button className="btn primary" disabled={!ok} onClick={() => setState(s => updateEntry(s, entry.id, { end: endMs }))}>
        Feierabend eintragen
      </button>
    </div>
  )
}

function Verlauf({ state, setState, now }) {
  const [editing, setEditing] = useState(null)
  const days = useMemo(() => groupByDay(state.entries, now), [state.entries, now])

  // Wochenweise gruppieren
  const weeks = []
  for (const d of days) {
    const w = startOfWeek(d.date)
    let g = weeks[weeks.length - 1]
    if (!g || g.start !== w) { g = { start: w, kw: isoWeek(d.date), days: [], total: 0 }; weeks.push(g) }
    g.days.push(d)
    g.total += d.total
  }

  function exportCSV() {
    const blob = new Blob([toCSV(state, Date.now())], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    const who = state.name.trim().replace(/[^\wäöüÄÖÜß-]+/g, '_')
    a.download = 'Arbeitszeit' + (who ? '_' + who : '') + '_' + new Date().toISOString().slice(0, 10) + '.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <section className="verlauf">
      <label className="name">
        Dein Name <span className="opt">(steht im Export)</span>
        <input value={state.name} onChange={e => setState(s => ({ ...s, name: e.target.value }))} placeholder="Vor- und Nachname" autoComplete="name" />
      </label>

      <div className="row">
        <h2>Verlauf</h2>
        <button className="btn ghost" onClick={exportCSV} disabled={!state.entries.length}>Export (Excel/CSV)</button>
      </div>

      {!weeks.length && <p className="empty">Noch keine Zeiten erfasst.</p>}

      {weeks.map(w => (
        <div className="week" key={w.start}>
          <div className="week-head"><span>KW {w.kw}</span><b>{fmtDuration(w.total)} h</b></div>
          {w.days.map(d => (
            <div className="day" key={d.key}>
              <div className="day-head"><span>{DAYSHORT.format(d.date)}</span><b>{fmtDuration(d.total)} h</b></div>
              {d.entries.map(e => (
                <button className="entry" key={e.id} onClick={() => setEditing(e)}>
                  <span className="times">{fmtTime(e.start)} – {e.end === null ? 'läuft' : fmtTime(e.end)}</span>
                  <span className="where">{e.site}{e.edited && <i title="nachträglich geändert"> · geändert</i>}</span>
                  <span className="dur">{fmtDuration(duration(e, now))}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ))}

      <p className="hint">Die Zeiten werden nur auf diesem Gerät gespeichert. Exportiere sie regelmäßig.</p>

      {editing && <Bearbeiten entry={editing} close={() => setEditing(null)} setState={setState} />}
    </section>
  )
}

function Bearbeiten({ entry, close, setState }) {
  const [start, setStart] = useState(toLocalInput(entry.start))
  const [end, setEnd] = useState(entry.end === null ? '' : toLocalInput(entry.end))
  const [site, setSite] = useState(entry.site)
  const s = fromLocalInput(start)
  const e = end === '' ? null : fromLocalInput(end)
  const valid = s !== null && (entry.end === null ? e === null || e > s : e !== null && e > s)

  function save() {
    setState(st => updateEntry(st, entry.id, { start: s, end: e, site: site.trim() }))
    close()
  }
  function remove() {
    if (confirm('Diesen Eintrag löschen?')) { setState(st => deleteEntry(st, entry.id)); close() }
  }

  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Eintrag bearbeiten" onClick={ev => ev.stopPropagation()}>
        <h2>Eintrag bearbeiten</h2>
        <label>Beginn<input type="datetime-local" value={start} onChange={ev => setStart(ev.target.value)} /></label>
        <label>Ende<input type="datetime-local" value={end} onChange={ev => setEnd(ev.target.value)} /></label>
        <label>Baustelle<input value={site} onChange={ev => setSite(ev.target.value)} /></label>
        {!valid && <p className="err">Das Ende muss nach dem Beginn liegen.</p>}
        <div className="row">
          <button className="btn red" onClick={remove}>Löschen</button>
          <span className="grow" />
          <button className="btn ghost" onClick={close}>Abbrechen</button>
          <button className="btn primary" onClick={save} disabled={!valid}>Speichern</button>
        </div>
      </div>
    </div>
  )
}
