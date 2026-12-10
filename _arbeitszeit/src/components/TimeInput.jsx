import { useEffect, useState } from 'react';

/** Normalisiert Eingaben wie „730“, „0730“, „7:3“, „7.30“ → „07:30“; ungültig → null */
export function normalizeTime(raw) {
  const s = String(raw || '').trim().replace(/[.,;h ]/g, ':');
  let h, m;
  if (s.includes(':')) [h, m] = s.split(':');
  else if (/^\d{1,2}$/.test(s)) { h = s; m = '0'; }
  else if (/^\d{3,4}$/.test(s)) { h = s.slice(0, -2); m = s.slice(-2); }
  else return null;
  const H = Number(h), M = Number(m || 0);
  if (!Number.isInteger(H) || !Number.isInteger(M) || H < 0 || H > 23 || M < 0 || M > 59) return null;
  return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`;
}

/**
 * 24-h-Uhrzeitfeld unabhängig von der Spracheinstellung des Handys (native time-Felder zeigen je
 * nach Gerät AM/PM). Ziffernblock, große Schrift; „0730“ wird beim Verlassen zu „07:30“.
 */
export default function TimeInput({ value, onChange, className = '', allowEmpty = true, ...rest }) {
  const [text, setText] = useState(value || '');
  const [bad, setBad] = useState(false);
  useEffect(() => { setText(value || ''); setBad(false); }, [value]);
  function commit() {
    if (!text.trim() && allowEmpty) { setBad(false); if (value) onChange(''); return; }
    const n = normalizeTime(text);
    if (!n) { setBad(true); return; }
    setBad(false); setText(n);
    if (n !== value) onChange(n);
  }
  return (
    <input type="text" inputMode="numeric" autoComplete="off" placeholder="hh:mm" maxLength={5}
      className={`inp inp-time ${bad ? 'inp-bad' : ''} ${className}`} value={text} aria-invalid={bad || undefined}
      onChange={(e) => setText(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); } }}
      onFocus={(e) => e.currentTarget.select()} {...rest} />
  );
}
