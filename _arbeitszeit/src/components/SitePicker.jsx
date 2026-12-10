import { useState } from 'react';
import { repo } from '../data/repository.js';
import Sheet from './Sheet.jsx';

export default function SitePicker({ sites, value, onPick, onClose }) {
  const [name, setName] = useState('');
  async function add(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const s = await repo.saveSite({ name: n });
    onPick(s.id);
  }
  return (
    <Sheet title="Baustelle wählen" onClose={onClose}>
      <ul className="pick-list">
        <li><button type="button" className={value == null ? 'on' : ''} onClick={() => onPick(null)}>ohne Baustelle</button></li>
        {sites.map((s) => (
          <li key={s.id}><button type="button" className={value === s.id ? 'on' : ''} onClick={() => onPick(s.id)}>{s.name}</button></li>
        ))}
      </ul>
      <form className="row" onSubmit={add}>
        <input className="inp" placeholder="Neue Baustelle" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" type="submit">Anlegen</button>
      </form>
    </Sheet>
  );
}
