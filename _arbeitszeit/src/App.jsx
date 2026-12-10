import { useEffect, useState } from 'react';
import { useData } from './useData.js';
import Home from './components/Home.jsx';
import Entries from './components/Entries.jsx';
import ExportView from './components/ExportView.jsx';
import Settings from './components/Settings.jsx';

const TABS = [
  { id: 'home', label: 'Stempeln', icon: '⏱' },
  { id: 'entries', label: 'Einträge', icon: '☰' },
  { id: 'export', label: 'Excel', icon: '⤓' },
  { id: 'settings', label: 'Einstellungen', icon: '⚙' },
];

export default function App() {
  const data = useData();
  const [tab, setTab] = useState('home');
  const [editDay, setEditDay] = useState(null); // Tag, der im Editor geöffnet werden soll

  useEffect(() => {
    if (!data) return;
    const t = data.settings.theme;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('az-theme', t); } catch { /* privat */ }
  }, [data?.settings.theme]);

  const openDay = (key) => { setEditDay(key); setTab('entries'); };

  return (
    <div className="app">
      <header className="bar">
        <a className="bar-home" href="../" aria-label="Zurück zu den Riedel-Tools">
          <span className="bar-mark">RB</span><span className="bar-back">← Riedel-Tools</span>
        </a>
        <span className="bar-title">Arbeitszeit</span>
      </header>
      <main className="main">
        {!data ? <p className="muted pad">Lade …</p> : (
          <>
            {tab === 'home' && <Home data={data} openDay={openDay} />}
            {tab === 'entries' && <Entries data={data} editDay={editDay} setEditDay={setEditDay} />}
            {tab === 'export' && <ExportView data={data} />}
            {tab === 'settings' && <Settings data={data} />}
          </>
        )}
      </main>
      <nav className="tabs" aria-label="Bereiche">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => { setTab(t.id); if (t.id !== 'entries') setEditDay(null); }}>
            <span className="tab-ic" aria-hidden="true">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
