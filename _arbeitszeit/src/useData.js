import { useCallback, useEffect, useState } from 'react';
import { repo, subscribe } from './data/repository.js';

/** Lädt Einträge, Baustellen und Einstellungen und hält sie bei Änderungen aktuell. */
export function useData() {
  const [state, setState] = useState(null);
  const load = useCallback(async () => {
    const [entries, sites, settings] = await Promise.all([repo.entries(), repo.sites(), repo.settings()]);
    setState({ entries, sites, settings });
  }, []);
  useEffect(() => { load(); return subscribe(load); }, [load]);
  return state;
}

/** Sekundentakt für die Live-Anzeige */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    const vis = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [intervalMs]);
  return now;
}
