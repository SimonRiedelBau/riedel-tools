import { useMemo, useState } from 'react';
import { repo } from '../data/repository.js';
import { useNow } from '../useData.js';
import { forgottenCheckout, homeStats, openSession, ruleBreak } from '../lib/calc.js';
import { floorMinute, fmtDate, fmtDur, fmtTime, timeOnDay, todayKey, WD_LONG, weekdayIdx, addDays } from '../lib/dates.js';
import SitePicker from './SitePicker.jsx';
import TimeInput from './TimeInput.jsx';

function fmtLive(min) {
  const total = Math.max(0, Math.floor(min * 60));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function Home({ data, openDay }) {
  const { entries, sites, settings } = data;
  const now = useNow(1000);
  const today = todayKey(now);
  const forgotten = forgottenCheckout(entries, now);
  const open = openSession(entries);
  const openToday = open && open.date === today ? open : null;
  const stats = useMemo(() => homeStats(entries, settings, now), [entries, settings, now]);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const activeSites = sites.filter((s) => s.active !== false);
  const site = activeSites.find((s) => s.id === settings.lastSiteId) || null;
  const siteName = (id) => sites.find((s) => s.id === id)?.name;

  async function checkIn() {
    setBusy(true);
    const t = floorMinute(Date.now());
    await repo.saveEntry({ date: todayKey(t), type: 'work', start: t, end: null, siteId: settings.askSite ? site?.id ?? null : null });
    navigator.vibrate?.(40);
    setBusy(false);
  }
  async function checkOut() {
    setBusy(true);
    const t = floorMinute(Date.now());
    await repo.saveEntry({ ...openToday, end: Math.max(t, openToday.start) });
    navigator.vibrate?.([30, 60, 30]);
    setBusy(false);
  }

  const t = stats.today;
  const working = !!openToday;
  return (
    <div className="home">
      {forgotten && <ForgottenCheckout entry={forgotten} settings={settings} now={now} siteName={siteName(forgotten.siteId)} />}

      <p className="today-date">{WD_LONG[weekdayIdx(today)]}, {fmtDate(today)}{t.holiday ? ` · ${t.holiday}` : ''}</p>

      {!forgotten && (
        <button type="button" className={`big ${working ? 'big-out' : 'big-in'}`} disabled={busy}
          onClick={working ? checkOut : checkIn}>
          <span className="big-label">{working ? 'Check out' : 'Check in'}</span>
          <span className="big-sub">
            {working
              ? `seit ${fmtTime(openToday.start)} Uhr${openToday.siteId ? ' · ' + (siteName(openToday.siteId) || '') : ''}`
              : 'Arbeitsbeginn jetzt erfassen'}
          </span>
        </button>
      )}

      {!working && !forgotten && settings.askSite && (
        <button type="button" className="site-chip" onClick={() => setPicker(true)}>
          <span className="muted">Baustelle</span>
          <strong>{site ? site.name : 'ohne Baustelle'}</strong>
          <span aria-hidden="true">▾</span>
        </button>
      )}

      <section className="stats" aria-label="Arbeitszeit">
        <div className="stat stat-main">
          <span className="stat-label">Heute netto</span>
          <span className={`stat-val ${working ? 'live' : ''}`}>{working ? fmtLive(t.netMin) : fmtDur(t.netMin)}</span>
          <span className="stat-sub">
            {t.sessions.length
              ? `${fmtTime(t.start)}–${t.open ? 'jetzt' : fmtTime(t.end)} · Pause ${t.breakMin} min${t.breakSource === 'rule' ? ' (automatisch)' : ''}`
              : t.type === 'holiday' ? 'Feiertag' : t.type === 'vacation' ? 'Urlaub' : t.type === 'sick' ? 'Krank' : `Soll ${fmtDur(t.targetMin)}`}
          </span>
          {working && <NextBreakHint spanMin={t.spanMin} rules={settings.breakRules} />}
        </div>
        <div className="stat">
          <span className="stat-label">Woche</span>
          <span className="stat-val">{fmtDur(stats.weekNet)}</span>
          <span className="stat-sub">von {fmtDur(stats.weekTarget)} Soll</span>
        </div>
        <div className="stat">
          <span className="stat-label">Überstunden</span>
          <span className={`stat-val ${stats.balanceYesterday < 0 ? 'neg' : 'pos'}`}>{fmtDur(stats.balanceYesterday, true)}</span>
          <span className="stat-sub">Stand gestern · mit heute {fmtDur(stats.balanceWithToday, true)}</span>
        </div>
      </section>

      {t.netMin > 600 && <p className="warn">Achtung: mehr als 10 Stunden Arbeitszeit heute (ArbZG § 3).</p>}

      <button type="button" className="link-btn" onClick={() => openDay(today)}>Heute bearbeiten / nachtragen →</button>

      {picker && (
        <SitePicker sites={activeSites} value={site?.id ?? null} onClose={() => setPicker(false)}
          onPick={async (id) => { await repo.saveSettings({ lastSiteId: id }); setPicker(false); }} />
      )}
    </div>
  );
}

function NextBreakHint({ spanMin, rules }) {
  const next = [...rules].sort((a, b) => a.afterMin - b.afterMin).find((r) => spanMin <= r.afterMin);
  const cur = ruleBreak(spanMin, rules);
  if (!next) return <span className="stat-sub">Pause {cur} min wird abgezogen</span>;
  return <span className="stat-sub">Ab {fmtDur(next.afterMin)} h Anwesenheit werden {next.breakMin} min Pause abgezogen</span>;
}

function ForgottenCheckout({ entry, settings, now, siteName }) {
  const wd = weekdayIdx(entry.date);
  // Vorschlag: Beginn + Sollzeit + Regelpause (mindestens Beginn + 1 h)
  const target = settings.targetMinutes[wd] || 480;
  const sugg = entry.start + (target + ruleBreak(target + 45, settings.breakRules)) * 60000;
  const [time, setTime] = useState(fmtTime(Math.min(sugg, timeOnDay(entry.date, '23:59'))));
  const [err, setErr] = useState('');
  async function save() {
    if (!time) { setErr('Bitte Uhrzeit eintragen.'); return; }
    let end = timeOnDay(entry.date, time);
    if (end <= entry.start) end = timeOnDay(addDays(entry.date, 1), time); // über Mitternacht
    if (end > now) { setErr('Die Uhrzeit liegt in der Zukunft.'); return; }
    if (end - entry.start > 16 * 3600000) { setErr('Mehr als 16 Stunden – bitte Uhrzeit prüfen.'); return; }
    await repo.saveEntry({ ...entry, end });
  }
  async function nowOut() {
    await repo.saveEntry({ ...entry, end: floorMinute(Date.now()), note: [entry.note, 'über Mitternacht gearbeitet'].filter(Boolean).join('; ') });
  }
  const nightShift = now - entry.start < 16 * 3600000;
  return (
    <section className="banner" role="alert">
      <h2>Check-out vergessen</h2>
      <p>
        Am <strong>{WD_LONG[wd]}, {fmtDate(entry.date)}</strong> eingecheckt um <strong>{fmtTime(entry.start)} Uhr</strong>
        {siteName ? ` (${siteName})` : ''}, aber nicht ausgecheckt. Wann war Feierabend?
      </p>
      <div className="row">
        <TimeInput value={time} onChange={(v) => { setTime(v); setErr(''); }} allowEmpty={false} aria-label="Uhrzeit Check-out" />
        <button type="button" className="btn btn-primary" onClick={save}>Nachtragen</button>
      </div>
      {err && <p className="err">{err}</p>}
      {nightShift && <button type="button" className="link-btn" onClick={nowOut}>Ich arbeite noch (Nachtschicht) – jetzt auschecken</button>}
    </section>
  );
}
