import { useRef, useState } from 'react';
import { repo } from '../data/repository.js';
import { DEFAULT_SETTINGS } from '../lib/calc.js';
import { fmtDur, WD_LONG } from '../lib/dates.js';
import { generateTestData } from '../lib/testdata.js';
import TimeInput from './TimeInput.jsx';

const toHM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const fromHM = (s) => { const [h, m] = (s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
/** „+12:30“, „-3:15“, „5“ → Minuten */
function parseSigned(s) {
  const t = String(s).trim().replace('−', '-').replace(',', '.');
  const neg = t.startsWith('-');
  const body = t.replace(/^[+-]/, '');
  const min = body.includes(':') ? fromHM(body) : Math.round(parseFloat(body || '0') * 60);
  return Number.isFinite(min) ? (neg ? -min : min) : 0;
}

export default function Settings({ data }) {
  const { settings, sites, entries } = data;
  const save = (patch) => repo.saveSettings(patch);
  const [newSite, setNewSite] = useState('');
  const [balance, setBalance] = useState(fmtDur(settings.startBalanceMin, true).replace('±', ''));
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null);
  const hasTest = entries.some((e) => e.test);

  const rules = [...settings.breakRules].sort((a, b) => a.afterMin - b.afterMin);
  const setRule = (i, patch) => save({ breakRules: rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  async function exportJSON() {
    const json = JSON.stringify(await repo.exportJSON(), null, 1);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Arbeitszeit_Sicherung_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setMsg('Sicherung gespeichert.');
  }
  async function importJSON(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!confirm(`Sicherung vom ${d.exportedAt?.slice(0, 10) || '?'} mit ${d.entries?.length ?? 0} Einträgen einspielen? Alle aktuellen Daten auf diesem Gerät werden ersetzt.`)) return;
      await repo.importJSON(d);
      setMsg('Sicherung eingespielt.');
    } catch (err) { setMsg('Import fehlgeschlagen: ' + err.message); }
  }
  async function addTestData() {
    if (!confirm('Testdaten für die letzten 3 Monate anlegen? Sie sind markiert und lassen sich wieder löschen.')) return;
    const d = generateTestData({ mariaHimmelfahrt: settings.mariaHimmelfahrt });
    await repo.deleteWhere((e) => e.test);
    for (const s of d.sites) if (!sites.some((x) => x.id === s.id)) await repo.saveSite(s);
    await repo.saveEntries(d.entries);
    setMsg(`${d.entries.length} Testeinträge angelegt.`);
  }
  async function removeTestData() {
    if (!confirm('Alle Testeinträge und Test-Baustellen löschen?')) return;
    await repo.deleteWhere((e) => e.test);
    for (const s of sites.filter((x) => x.test)) await repo.deleteSite(s);
    setMsg('Testdaten gelöscht.');
  }

  return (
    <div className="page settings">
      <h2>Einstellungen</h2>

      <section className="card">
        <h3>Sollarbeitszeit je Wochentag</h3>
        <div className="grid2">
          {WD_LONG.map((w, i) => (
            <label key={w} className="fld"><span>{w}</span>
              <TimeInput value={toHM(settings.targetMinutes[i] || 0)} allowEmpty={false}
                onChange={(v) => { const t = [...settings.targetMinutes]; t[i] = fromHM(v); save({ targetMinutes: t }); }} />
            </label>
          ))}
        </div>
        <p className="muted small">Woche: {fmtDur(settings.targetMinutes.reduce((a, b) => a + b, 0))} h</p>
      </section>

      <section className="card">
        <h3>Pausenregel</h3>
        <p className="muted small">Automatischer Abzug nach Anwesenheit (ArbZG § 4: mehr als 6 h → 30 min, mehr als 9 h → 45 min). Längere Unterbrechungen zwischen zwei Zeiträumen zählen als Pause.</p>
        {rules.map((r, i) => (
          <div className="row" key={i}>
            <label className="fld"><span>mehr als</span>
              <TimeInput value={toHM(r.afterMin)} allowEmpty={false} onChange={(v) => setRule(i, { afterMin: fromHM(v) })} /></label>
            <label className="fld"><span>Pause (min)</span>
              <input type="number" inputMode="numeric" min="0" className="inp inp-num" value={r.breakMin} onChange={(e) => setRule(i, { breakMin: Math.max(0, Number(e.target.value) || 0) })} /></label>
            <button type="button" className="icon-btn" aria-label="Regel löschen" onClick={() => save({ breakRules: rules.filter((_, j) => j !== i) })}>🗑</button>
          </div>
        ))}
        <div className="row">
          {rules.length < 5 && <button type="button" className="btn" onClick={() => save({ breakRules: [...rules, { afterMin: (rules.at(-1)?.afterMin ?? 300) + 60, breakMin: 15 }] })}>+ Regel</button>}
          <button type="button" className="btn" onClick={() => save({ breakRules: DEFAULT_SETTINGS.breakRules })}>ArbZG-Standard</button>
        </div>
      </section>

      <section className="card">
        <h3>Überstundenkonto</h3>
        <div className="row">
          <label className="fld grow"><span>Erfassungsbeginn</span>
            <input type="date" className="inp" value={settings.trackingStart || ''} onChange={(e) => save({ trackingStart: e.target.value || null })} /></label>
          <label className="fld grow"><span>Startsaldo (h:mm)</span>
            <input className="inp" inputMode="text" value={balance} placeholder="+0:00" onChange={(e) => setBalance(e.target.value)}
              onBlur={() => { const m = parseSigned(balance); save({ startBalanceMin: m }); setBalance(fmtDur(m, true).replace('±', '')); }} /></label>
        </div>
        <p className="muted small">Ohne Erfassungsbeginn zählt das Soll ab dem ersten Eintrag. Der Startsaldo übernimmt Überstunden aus der Zeit davor.</p>
      </section>

      <section className="card">
        <h3>Baustellen</h3>
        <label className="toggle"><input type="checkbox" checked={settings.askSite} onChange={(e) => save({ askSite: e.target.checked })} /> Baustelle auf dem Startbildschirm wählen</label>
        <ul className="site-list">
          {sites.map((s) => (
            <li key={s.id} className={s.active === false ? 'inactive' : ''}>
              <input className="inp" defaultValue={s.name} aria-label="Name der Baustelle"
                onBlur={(e) => { const n = e.target.value.trim(); if (n && n !== s.name) repo.saveSite({ ...s, name: n }); }} />
              <button type="button" className="btn" onClick={() => repo.saveSite({ ...s, active: s.active === false })}>{s.active === false ? 'Aktivieren' : 'Archiv'}</button>
              <button type="button" className="icon-btn" aria-label="Baustelle löschen" onClick={() => confirm(`Baustelle „${s.name}“ löschen? Einträge bleiben erhalten.`) && repo.deleteSite(s)}>🗑</button>
            </li>
          ))}
        </ul>
        <form className="row" onSubmit={async (e) => { e.preventDefault(); if (newSite.trim()) { await repo.saveSite({ name: newSite.trim() }); setNewSite(''); } }}>
          <input className="inp grow" placeholder="Neue Baustelle" value={newSite} onChange={(e) => setNewSite(e.target.value)} />
          <button className="btn" type="submit">Anlegen</button>
        </form>
      </section>

      <section className="card">
        <h3>Allgemein</h3>
        <label className="fld"><span>Name (erscheint im Excel)</span>
          <input className="inp" defaultValue={settings.name} onBlur={(e) => save({ name: e.target.value.trim() })} /></label>
        <span className="fld-label">Darstellung</span>
        <fieldset className="seg" aria-label="Darstellung">
          {[['system', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([id, l]) => (
            <button key={id} type="button" className={settings.theme === id ? 'on' : ''} onClick={() => save({ theme: id })}>{l}</button>
          ))}
        </fieldset>
        <label className="toggle"><input type="checkbox" checked={settings.mariaHimmelfahrt} onChange={(e) => save({ mariaHimmelfahrt: e.target.checked })} /> Mariä Himmelfahrt (15.08.) ist Feiertag</label>
        <p className="muted small">Feiertage Bayern werden automatisch berücksichtigt (Soll = 0). Mariä Himmelfahrt gilt nur in Gemeinden mit überwiegend katholischer Bevölkerung.</p>
      </section>

      <section className="card">
        <h3>Datensicherung</h3>
        <p className="muted small">Alle Daten liegen nur auf diesem Gerät (IndexedDB). Regelmäßig sichern – z. B. vor einem Handywechsel.</p>
        <div className="row">
          <button type="button" className="btn grow" onClick={exportJSON}>Sicherung exportieren</button>
          <button type="button" className="btn grow" onClick={() => fileRef.current?.click()}>Sicherung importieren</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJSON} />
        </div>
      </section>

      <section className="card">
        <h3>Testdaten</h3>
        <p className="muted small">Erzeugt 3 Monate Beispieldaten (Urlaub, Krank, lange Tage, geteilter Tag), um den Excel-Export zu prüfen.</p>
        <div className="row">
          <button type="button" className="btn grow" onClick={addTestData}>Testdaten erzeugen</button>
          {hasTest && <button type="button" className="btn btn-danger-ghost grow" onClick={removeTestData}>Testdaten löschen</button>}
        </div>
      </section>
      {msg && <p className="toast" role="status" onClick={() => setMsg('')}>{msg}</p>}
      <p className="muted small center">Riedel-Tools · Arbeitszeit · Version {__APP_VERSION__}</p>
    </div>
  );
}
